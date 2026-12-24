import unittest
from unittest.mock import Mock, patch

from app import main
from app.transcript_provider import ProviderError, fetch_segments


def response(status, data):
    result = Mock()
    result.status_code = status
    result.json.return_value = data
    return result


class ProviderTests(unittest.TestCase):
    def setUp(self):
        main.transcript_cache.clear()

    @patch("app.transcript_provider.requests.get")
    def test_immediate_captions_keep_timestamps(self, get):
        get.return_value = response(200, {"content": [{"text": "Hello", "offset": 65000, "duration": 2000}]})
        with patch.object(main, "supadata_key", "test-key"):
            self.assertEqual(main.get_transcript("abcdefghijk"), ["[1:05] Hello"])
        self.assertEqual(main.transcript_cache["abcdefghijk"][2], 67)
        self.assertEqual(get.call_args.kwargs["params"]["mode"], "native")

    @patch("app.transcript_provider.time.sleep")
    @patch("app.transcript_provider.requests.get")
    def test_long_video_job(self, get, sleep):
        content = [{"text": "Later", "offset": 7200000, "duration": 1000}]
        get.side_effect = [response(202, {"jobId": "job-123"}),
                           response(200, {"status": "active"}),
                           response(200, {"status": "completed", "content": content})]
        waiting = Mock()
        self.assertEqual(fetch_segments("abcdefghijk", "test-key", waiting), content)
        waiting.assert_called_once()
        self.assertEqual(get.call_count, 3)

    @patch("app.transcript_provider.requests.get")
    def test_provider_errors(self, get):
        for status, code in ((401, "provider_key"), (429, "provider_limit"), (206, "no_captions"), (500, "provider_service")):
            with self.subTest(status=status):
                get.return_value = response(status, {})
                with self.assertRaises(ProviderError) as caught:
                    fetch_segments("abcdefghijk", "test-key")
                self.assertEqual(caught.exception.code, code)

    def test_paste_skips_provider(self):
        with patch.object(main, "supadata_key", "test-key"), patch.object(main, "fetch_segments") as fetch:
            self.assertEqual(main.get_transcript("abcdefghijk", "Pasted text"), ["Pasted text"])
            fetch.assert_not_called()


if __name__ == "__main__":
    unittest.main()
