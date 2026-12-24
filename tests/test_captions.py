import unittest
from unittest.mock import MagicMock, patch

from youtube_transcript_api import NoTranscriptFound, RequestBlocked, TranscriptsDisabled, VideoUnavailable

from app.main import CaptionError, get_transcript, transcript_cache


VIDEO = "abcdefghijk"


class CaptionTests(unittest.TestCase):
    def setUp(self):
        transcript_cache.clear()

    @patch("app.main.YouTubeTranscriptApi")
    def test_errors_are_actionable(self, api):
        for error, code in ((RequestBlocked(VIDEO), "blocked"),
                            (TranscriptsDisabled(VIDEO), "no_captions"),
                            (VideoUnavailable(VIDEO), "video_unavailable")):
            with self.subTest(code=code):
                api.return_value.list.side_effect = error
                with self.assertRaises(CaptionError) as caught:
                    get_transcript(VIDEO)
                self.assertEqual(caught.exception.code, code)

    @patch("app.main.YouTubeTranscriptApi")
    def test_empty_track_list(self, api):
        tracks = MagicMock()
        tracks.find_transcript.side_effect = NoTranscriptFound(VIDEO, ["en"], [])
        tracks.__iter__.return_value = iter([])
        api.return_value.list.return_value = tracks
        with self.assertRaises(CaptionError) as caught:
            get_transcript(VIDEO)
        self.assertEqual(caught.exception.code, "no_captions")

    def test_pasted_transcript_does_not_enter_shared_cache(self):
        self.assertEqual(get_transcript(VIDEO, "First line\nSecond line"), ["First line", "Second line"])
        self.assertNotIn(VIDEO, transcript_cache)


if __name__ == "__main__":
    unittest.main()
