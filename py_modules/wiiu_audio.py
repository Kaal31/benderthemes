"""Bounded BFSAR named sound extraction and direct sample-trigger resolution.
No native code executes; compound sequence synthesis is not approximated.
Format references: switch-libpulsar archive/sound/WSD readers and vgmstream FWAV/FSTM.
"""
import hashlib
import json
import os
import re
import struct
import tempfile
import threading
from pathlib import Path
import n3ds_audio

VERSION = 6
MAX_ARCHIVE = 256 * 1024 * 1024
MAX_ENTRIES = 8192
MAX_DECODED = 96 * 1024 * 1024
_lock = threading.Lock()


class Archive:
    def __init__(self, data, magic):
        self.data = data
        if len(data) < 0x20 or len(data) > MAX_ARCHIVE or data[:4] != magic:
            raise ValueError("Invalid Nintendo sound archive")
        self.endian = ">" if data[4:6] == b"\xfe\xff" else "<" if data[4:6] == b"\xff\xfe" else None
        if not self.endian:
            raise ValueError("Invalid sound archive header")
        declared = self.u32(12)
        # Sized references in real FSAR/FGRP files include 0x20 alignment padding.
        if not 0x20 <= declared <= len(data) or len(data) - declared > 31 or any(data[declared:]):
            raise ValueError("Invalid sound archive header")
        self.data = data[:declared]
        count = self.get("H", 16)[0]
        if not 1 <= count <= 8:
            raise ValueError("Invalid sound section count")
        self.sections = {}
        for i in range(count):
            kind = self.get("H", 20 + i * 12)[0]
            offset, size = self.get("II", 24 + i * 12)
            self.take(offset, size)
            if size < 8:
                raise ValueError("Truncated sound section")
            self.sections[kind] = (offset, size)

    def get(self, fmt, offset):
        size = struct.calcsize(fmt)
        return struct.unpack(self.endian + fmt, self.take(offset, size))

    def u32(self, offset):
        return self.get("I", offset)[0]

    def take(self, offset, size):
        if offset < 0 or size < 0 or offset + size > len(self.data):
            raise ValueError("Sound reference outside archive")
        return self.data[offset:offset + size]

    def section(self, kind, magic):
        offset, size = self.sections[kind]
        if self.take(offset, 4) != magic:
            raise ValueError("Invalid sound section")
        return offset

    def ref(self, offset, base):
        relative = self.u32(offset + 4)
        if relative == 0xFFFFFFFF:
            raise ValueError("Unresolved sound reference")
        target = base + relative
        self.take(target, 4)
        return target

    def table(self, offset):
        count = self.u32(offset)
        if count > MAX_ENTRIES:
            raise ValueError("Sound table limit")
        self.take(offset + 4, count * 8)
        return [self.ref(offset + 4 + i * 8, offset) for i in range(count)]


def sounds(data):
    archive = Archive(data, b"FSAR")
    info = archive.section(0x2001, b"INFO")
    file_section = archive.section(0x2002, b"FILE")
    strg = archive.section(0x2000, b"STRG")
    string_table = archive.ref(strg + 8, strg + 8)
    count = archive.u32(string_table)
    if count > MAX_ENTRIES:
        raise ValueError("Sound string limit")
    names = []
    for i in range(count):
        entry = string_table + 4 + i * 12
        offset, size = archive.get("II", entry + 4)
        if not 1 <= size <= 1024:
            raise ValueError("Invalid sound name")
        names.append(archive.take(string_table + offset, size).split(b"\0", 1)[0].decode("utf-8", "replace"))
    files = archive.table(archive.ref(info + 0x38, info + 8))
    waves = archive.table(archive.ref(info + 0x20, info + 8))
    banks = archive.table(archive.ref(info + 0x18, info + 8)) if archive.u32(info + 0x1C) not in (0, 0xFFFFFFFF) else []
    entries = archive.table(archive.ref(info + 8, info + 8))
    grouped = {}

    # A file with an unresolved FILE offset can live inside an embedded FGRP.
    # The group INFO table gives its original FSAR file ID and a sized reference
    # into that group's FILE section. No external paths are opened.
    for entry in files:
        if archive.get('H', entry)[0] != 0x220C:
            continue
        block = archive.ref(entry, entry)
        offset, size = archive.get('II', block + 4)
        if offset == 0xFFFFFFFF or size == 0xFFFFFFFF:
            continue
        start = file_section + 8 + offset
        if archive.take(start, 4) != b'FGRP':
            continue
        group = Archive(archive.take(start, size), b'FGRP')
        gi = group.section(0x7800, b'INFO')
        gf = group.section(0x7801, b'FILE')
        for record in group.table(gi + 8):
            identifier = group.u32(record)
            relative, length = group.get('II', record + 8)
            if identifier >= len(files) or relative == 0xFFFFFFFF or length == 0xFFFFFFFF:
                continue
            if length > n3ds_audio.MAX_INPUT * 4:
                raise ValueError('Grouped sound file too large')
            grouped.setdefault(identifier, group.take(gf + 8 + relative, length))

    def file_data(index):
        if index >= len(files):
            raise ValueError("Invalid sound file index")
        entry = files[index]
        if archive.get("H", entry)[0] != 0x220C:
            raise ValueError("External/group sound file is not embedded")
        block = archive.ref(entry, entry)
        offset, size = archive.get("II", block + 4)
        if offset == 0xFFFFFFFF or size == 0xFFFFFFFF:
            if index in grouped:
                return grouped[index]
            raise ValueError('Sound file is not embedded in the archive or its groups')
        if size > n3ds_audio.MAX_INPUT * 4:
            raise ValueError("Embedded sound file too large")
        return archive.take(file_section + 8 + offset, size)

    def wave_data(archive_id, wave_index):
        archive_id &= 0xFFFFFF
        if archive_id >= len(waves):
            raise ValueError('Invalid wave archive ID')
        war = Archive(file_data(archive.u32(waves[archive_id])), b'FWAR')
        table = war.section(0x6800, b'INFO') + 8
        if wave_index >= war.u32(table):
            raise ValueError('Invalid wave archive index')
        offset, size = war.get('II', table + 8 + wave_index * 12)
        wf = war.section(0x6801, b'FILE')
        return war.take(wf + 8 + offset, size)

    def single_sample_sequence(payload, entry):
        """Resolve sample-trigger sequences without inventing a synthesizer.

        UI cues and replacement menu songs often play one bank sample at its
        recorded pitch. Compound/polyphonic or DSP-dependent sequences stay
        explicit unsupported entries instead of playing a guessed sound.
        """
        seq = Archive(payload, b'FSEQ')
        section = seq.section(0x5000, b'DATA')
        section_end = section + seq.sections[0x5000][1]
        details = archive.ref(entry + 12, entry)
        pos = section + 8 + archive.u32(details + 16)
        bank_table = archive.ref(details, details)
        bank_count = archive.u32(bank_table)
        if not 0 < bank_count <= 4:
            raise ValueError('Invalid sequence bank table')
        bank_ids = [archive.u32(bank_table + 4 + k * 4) & 0xFFFFFF for k in range(bank_count)]
        program, bank_slot, volume, velocity, note, transpose = 0, 0, 1.0, 127, None, 0
        stack, visited = [], set()

        def byte():
            nonlocal pos
            if not section + 8 <= pos < section_end:
                raise ValueError('Sequence command outside DATA section')
            value = seq.take(pos, 1)[0]
            pos += 1
            return value

        def variable():
            value = 0
            for _ in range(4):
                b = byte();value = (value << 7) | (b & 127)
                if not b & 128:
                    return value
            raise ValueError('Invalid sequence variable length')

        for _ in range(256):
            if pos in visited:
                raise ValueError('Repeated sequence subroutine requires synthesis')
            visited.add(pos)
            command = byte()
            if command < 0x80:
                if note is not None:
                    raise ValueError('Multiple sequence notes require synthesis')
                note, velocity = command, byte()
                variable()  # gate length; recorded sample retains its own tail/loop
            elif command == 0x80:
                variable()
            elif command == 0x81:
                program = variable()
            elif command in (0x89, 0x8A):
                target = int.from_bytes(bytes((byte(), byte(), byte())), 'big')
                if command == 0x8A:
                    if len(stack) >= 8:
                        raise ValueError('Sequence call stack limit')
                    stack.append(pos)
                pos = section + 8 + target
                if command == 0x89 and pos in visited and note is not None:
                    break  # a single recorded sample repeating from the beginning
            elif command == 0xFD and stack:
                pos = stack.pop()
            elif command in (0xFD, 0xFF):
                break
            elif command == 0xFE:
                byte();byte()
            elif command in (0xB0, 0xB6, 0xC0, 0xC1, 0xC2, 0xC3, 0xC7, 0xD5):
                value = byte()
                if command == 0xB6:
                    bank_slot = value
                elif command in (0xC1, 0xC2, 0xD5):
                    volume *= min(1, value / 127)
                elif command == 0xC3:
                    transpose = value if value < 128 else value - 256
            elif command == 0xE1:
                byte();byte()
            else:
                raise ValueError('Sequence command %02x requires synthesis' % command)
        else:
            raise ValueError('Sequence command limit')
        if note is None or not 0 <= bank_slot < len(bank_ids) or bank_ids[bank_slot] >= len(banks):
            raise ValueError('Sequence has no directly playable sample')
        bank = Archive(file_data(archive.u32(banks[bank_ids[bank_slot]])), b'FBNK')
        bi = bank.section(0x5800, b'INFO')
        table = bank.ref(bi + 16, bi + 8)
        if program >= bank.u32(table):
            raise ValueError('Invalid sequence program')
        region = bank.ref(table + 4 + program * 8, table)
        for value in (note + transpose, velocity):
            kind = bank.get('H', region)[0]
            body = bank.ref(region, region)
            if kind == 0x6000:
                reference = body
            elif kind == 0x6001:
                count = bank.u32(body)
                if not 0 < count <= 128:
                    raise ValueError('Invalid instrument index count')
                bounds = bank.take(body + 4, count)
                selected = next((k for k, limit in enumerate(bounds) if value <= limit), None)
                if selected is None:
                    raise ValueError('Note is outside instrument regions')
                reference = (body + 4 + count + 3) // 4 * 4 + selected * 8
            elif kind == 0x6002:
                low, high = bank.take(body, 2)
                if not low <= value <= high:
                    raise ValueError('Note is outside instrument range')
                reference = body + 4 + (value - low) * 8
            else:
                raise ValueError('Unsupported instrument region')
            region = bank.ref(reference, body)
        wave_index, mask = bank.get('II', region)
        flags, at = {}, region + 8
        for bit in range(32):
            if mask & (1 << bit):
                flags[bit] = bank.u32(at);at += 4
        if note + transpose != (flags.get(0, 60) & 255) or flags.get(3, 0x3F800000) != 0x3F800000:
            raise ValueError('Pitched instrument requires resampling')
        table = bank.ref(bi + 8, bi + 8)
        if wave_index >= bank.u32(table):
            raise ValueError('Invalid bank wave index')
        archive_id, sample_id = bank.get('II', table + 4 + wave_index * 8)
        return wave_data(archive_id, sample_id), volume * min(1, velocity / 127) * min(1, (flags.get(1, 127) & 255) / 127)

    result, errors = [], []
    for i, entry in enumerate(entries):
        name = "sound_" + str(i)
        try:
            if archive.u32(entry + 20) & 1:
                string_index = archive.u32(entry + 24)
                if string_index >= len(names):
                    raise ValueError("Invalid sound name index")
                name = names[string_index]
            payload = file_data(archive.u32(entry))
            volume = min(1, archive.data[entry + 8] / 127)
            if payload[:4] == b'FSEQ':
                payload, gain = single_sample_sequence(payload, entry)
                volume *= gain
            if payload[:4] == b"FWSD":
                wsd = Archive(payload, b"FWSD")
                wi = wsd.section(0x6800, b"INFO")
                details = archive.ref(entry + 12, entry)
                sound_index = archive.u32(details)
                configs = wsd.table(wsd.ref(wi + 16, wi + 8))
                if sound_index >= len(configs):
                    raise ValueError("Invalid wave sound index")
                notes = wsd.table(wsd.ref(configs[sound_index] + 16, configs[sound_index]))
                if len(notes) != 1:
                    raise ValueError("Layered wave sound requires synthesis")
                wave_id = wsd.u32(notes[0])
                wave_table = wsd.ref(wi + 8, wi + 8)
                if wave_id >= wsd.u32(wave_table):
                    raise ValueError("Invalid wave ID")
                archive_id, wave_index = wsd.get("II", wave_table + 4 + wave_id * 8)
                payload = wave_data(archive_id, wave_index)
            if payload[:4] not in (b"FWAV", b"FSTM"):
                raise ValueError("Sound sequence or unsupported audio resource")
            payload = Archive(payload, payload[:4]).data
            result.append({"name": name, "data": payload, "volume": volume})
        except (ValueError, KeyError, IndexError, struct.error) as error:
            errors.append(name + ": " + str(error))
    return result, errors


# Only names with identifiable UI meaning are mapped. All others remain in inventory.
def cue_kind(name):
    label = name.lower()
    if label.endswith('_off'):
        return None  # release tails are not the original button press
    if label.startswith('se_folder_'):
        return 'cancel' if label == 'se_folder_close' else 'folder' if label == 'se_folder_open' else None
    if label.startswith(('se_set_', 'se_mii_')):
        return None  # settings calibration and Mii reactions are not menu actions
    if re.search(r"(?:bgm|music).*(?:menu|cafe|barista|home|men_tv|men_drc)|(?:menu|cafe|barista|home).*(?:bgm|music)", label):
        return "music"
    if re.search(r'^se_cmn_(?:select|unselect)', label):
        return 'cursor'
    for kind, words in (("cancel", ("cancel", "back", "return")), ("cursor", ("cursor", "focus", "move")), ("launch", ("decide", "confirm", "launch", "select")), ("folder", ("folder", "open"))):
        if any(word in label for word in words):
            return kind
    return None


def publish(label, data, root):
    folder = "WiiU - " + re.sub(r"[^\w.-]+", "_", label)[:40] + " - " + hashlib.sha256(bytes([VERSION]) + data).hexdigest()[:20]
    target = Path(root) / folder
    with _lock:
        ready = target / "pack.json"
        if not ready.exists():
            items, errors = sounds(data)
            Path(root).mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(prefix=".wiiu-audio-", dir=root) as temp:
                stage = Path(temp)
                decoded, inventory, total, loop = {}, [], 0, None
                # Prefer the menu's real common navigation/confirm/cancel cues
                # over similarly named Mii/settings actions.
                items.sort(key=lambda item:(0 if item['name'].upper() in ('SE_CMN_SELECT_CURSOR','SE_CMN_DECIDE','SE_CMN_CANCEL','SE_FOLDER_OPEN','BGM_MEN_TV') else 1))
                for item in items:
                    kind = cue_kind(item["name"])
                    inventory.append({"name": item["name"], "mapping": kind})
                    if not kind or kind in decoded:
                        continue
                    try:
                        result = n3ds_audio.decode(item["data"], item["volume"])
                        total += len(result["wav"])
                        if total > MAX_DECODED:
                            raise ValueError("Decoded audio budget exceeded")
                        filename = "menu_music.wav" if kind == "music" else kind + ".wav"
                        (stage / filename).write_bytes(result["wav"])
                        decoded[kind] = filename
                        if kind == "music":
                            loop = result["loop"]
                    except (ValueError, KeyError, IndexError, struct.error) as error:
                        errors.append(item["name"] + ": " + str(error))
                mappings = {event: [decoded[kind]] for event, kind in {
                    "deck_ui_navigation.wav": "cursor", "deck_ui_tile_scroll.wav": "cursor",
                    "deck_ui_default_activation.wav": "launch", "deck_ui_launch_game.wav": "launch",
                    "deck_ui_hide_modal.wav": "cancel", "deck_ui_out_of_game_detail.wav": "cancel",
                    "deck_ui_show_modal.wav": "folder", "deck_ui_into_game_detail.wav": "folder",
                }.items() if kind in decoded}
                # Keep the full compatibility report, but don't surface hundreds
                # of unsupported console-only voice/sequence entries as errors
                # for a skin whose mapped UI cues loaded successfully.
                active_errors = [error for error in errors if cue_kind(error.split(':', 1)[0]) and cue_kind(error.split(':', 1)[0]) not in decoded]
                meta = {"name": label + " (Wii U theme audio)", "music": "music" in decoded, "musicLoop": loop,
                        "mappings": mappings, "ignore": [], "audioErrors": active_errors, "audioUnsupported": errors, "audioInventory": inventory}
                (stage / "pack.json").write_text(json.dumps(meta), encoding="utf-8")
                target.mkdir(parents=True, exist_ok=True)
                for filename in decoded.values():
                    os.replace(stage / filename, target / filename)
                os.replace(stage / "pack.json", ready)
        meta = json.loads(ready.read_text(encoding="utf-8"))
        return {"musicPack": folder if meta["music"] else "", "soundPack": folder if meta["mappings"] else "",
                "audioErrors": meta["audioErrors"], "audioUnsupported": meta.get('audioUnsupported', []), "audioInventory": meta["audioInventory"]}
