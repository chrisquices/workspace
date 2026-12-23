"""Discovery, parsing, option domains and exit codes, before any media is opened."""
import json
import unittest

from support import FORMATS, OPTIONS, PreviewCase, arguments


class CommandLine(PreviewCase):
    def test_help_and_description_advertise_the_supported_commands_in_caller_order(self):
        help_text = self.run_cli("--help")
        description = self.run_cli("--describe")

        for result in (help_text, description):
            self.assertEqual(result.returncode, 0)
            self.assertEqual(result.stderr, "")
            self.assertNotIn("\x1b", result.stdout)
        for heading in ("SneakPeek", "Usage", "Options", "Examples", "--help", "--describe"):
            self.assertIn(heading, help_text.stdout)
        contract = json.loads(description.stdout)
        self.assertEqual(contract["metadata"]["id"], "urn:cli-sneakpeek:contract")
        self.assertEqual([item["name"] for item in contract["options"][:4]],
                         ["input", "output", "overwrite-output", "type"])
        branches = {item["when-type"]: item for item in contract["options"][4:]}
        self.assertEqual(branches.keys(), OPTIONS.keys())
        for kind, options in OPTIONS.items():
            with self.subTest(kind=kind):
                self.assertIn(kind, help_text.stdout)
                self.assertEqual(branches[kind]["allowed-output-formats"], [FORMATS[kind]])
                self.assertEqual([item["name"] for item in branches[kind]["options"]],
                                 [name.replace("_", "-") for name in options])

    def test_unknown_switches_and_short_aliases_have_a_distinct_error(self):
        for token in ("--missing", "-h", "--type=static-from-image"):
            with self.subTest(token=token):
                self.response(self.run_cli(token), "unknown-option", f"Unknown option '{token}'")

    def test_requires_all_and_only_the_selected_options_in_order(self):
        valid = arguments("static-from-image", "in", "out.webp")
        for args, message in [
            ([], "Missing required option --input"),
            (["--help", "--input", "in"], "Use --help alone"),
            (["--describe", "--help"], "Use --describe alone"),
            (["--input", "--output"], "Missing separate value for --input"),
            (["--input", b"\xff"], "UTF-8"),
            (["--output", "out.webp"], "Expected --input, received --output"),
            (valid[:2] * 2, "Expected --output, received --input"),
            (valid[:7] + ["unknown"], "Invalid value for --type"),
            (valid[:8] + valid[10:12] + valid[8:10] + valid[12:], "Expected --width, received --height"),
            (valid[:-2], "Missing required option --quality"),
            (valid[:-1], "Missing separate value for --quality"),
            (valid + ["--page-number", "1"], "Unexpected argument --page-number"),
            (valid + ["extra"], "Unexpected argument extra"),
        ]:
            with self.subTest(args=args):
                self.response(self.run_cli(*args), "invalid-options", message)
        self.assertFalse((self.root / "out.webp").exists())

    def test_paths_must_name_local_files(self):
        for path in ("https://example.invalid/a", "file:///tmp/a", "-", ".", "..", "", "folder/"):
            with self.subTest(path=path):
                self.reject("static-from-image", path, "out.webp", "invalid-options", "--input")
        self.reject("static-from-image", "in", "folder/", "invalid-options", "--output")

    def test_output_extension_is_checked_for_every_operation_before_file_access(self):
        for kind, extension in FORMATS.items():
            with self.subTest(kind=kind):
                output = "wrong.png" if extension == "webp" else "wrong.webp"
                self.reject(kind, "missing", output, "invalid-options", "--output")
        for output in ("extensionless", ".webp", "dot.webp/filename"):
            with self.subTest(output=output):
                self.reject("static-from-image", "missing", output, "invalid-options", "--output")

    def test_literal_enum_syntax_and_range_checks_identify_the_offending_flag(self):
        cases = {
            "static-from-image": dict(overwrite=["1", "False"], fit=["stretch"], width=[0, 16384, "AUTO", "1.0"],
                                      height=["01", "9007199254740992"], quality=[0, 101]),
            "static-from-video": dict(timestamp=["-1", "1e2", ".5", "NaN", "0.1234567890123456789"]),
            "static-from-document": dict(width=["auto"], page_number=[0]),
            "animated-from-document": dict(height=["auto"], page_count=[0], page_duration=[0.99]),
            "animated-from-video": dict(cut_count=[0], cut_duration=[0.999], frames_per_second=[0, 61]),
            "contact-sheet-from-video": dict(tile_width=[0], tile_height=[16384], tile_rows=[0],
                                             tile_columns=[0, 13], include_timestamps=["yes"]),
            "sprite-sheet-from-video": dict(tile_columns=[21], sampling_interval=[0.9]),
            "waveform-image-from-audio": dict(waveform_color=["#fff", "#FF00GG", "ff00ff"],
                                              background_color=["#1122334", "#11223344\n"]),
            "waveform-data-from-audio": dict(waveform_points=[0, "1.5"]),
            "sample-from-audio": dict(bitrate=[12, 200, 321]),
            "artwork-from-audio": dict(height=["auto"]),
        }
        for kind, fields in cases.items():
            extension = FORMATS[kind]
            for option, values in fields.items():
                flag = "--overwrite-output" if option == "overwrite" else "--" + option.replace("_", "-")
                for value in values:
                    with self.subTest(kind=kind, option=option, value=value):
                        self.reject(kind, "missing", "out." + extension, "invalid-options", flag, **{option: value})

    def test_end_time_minimum_uses_the_requested_start_in_every_timed_operation(self):
        for kind, output in (("animated-from-video", "out.webp"), ("waveform-image-from-audio", "out.webp"),
                             ("waveform-data-from-audio", "out.json"), ("sample-from-audio", "out.mp3")):
            with self.subTest(kind=kind):
                self.reject(kind, "missing", output, "invalid-options", "--end-time minimum is 1.25",
                            start_time=0.25, end_time=1.249)
                self.reject(kind, "missing", output, "unreadable-input", start_time=0.25, end_time=1.25)


if __name__ == "__main__":
    unittest.main()
