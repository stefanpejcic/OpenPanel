import datetime, unittest

from assess_ai import assess

TODAY = datetime.date(2026, 12, 23)


def finding(i, **kw):
    return {"id": i, "component": "Podman", "title": "t", "detail": "d", "severity": "HIGH", "status": "open", **kw}


class Assess(unittest.TestCase):
    def run_it(self, findings, cache=None, base="facts", today=TODAY, limit=10, answer=("not_affected", "why")):
        calls = []
        keep, asked, failed = assess(findings, cache or {}, base, lambda f: calls.append(f["id"]) or answer, today, limit)
        return keep, calls

    def test_only_unconfirmed_open_ones(self):
        fs = [finding("a"), finding("b", affected=True), finding("c", affected=False), finding("d", status="not_affected")]
        _, calls = self.run_it(fs)
        self.assertEqual(calls, ["a"])
        self.assertEqual(fs[0]["ai"]["note"], "why")
        self.assertEqual(fs[0]["status"], "open")
        self.assertNotIn("ai", fs[1])

    def test_kept_until_something_changes(self):
        keep, _ = self.run_it([finding("a")])
        self.assertEqual(self.run_it([finding("a")], keep)[1], [])
        self.assertEqual(self.run_it([finding("a", detail="new range")], keep)[1], ["a"])
        self.assertEqual(self.run_it([finding("a")], keep, base="other facts")[1], ["a"])
        self.assertEqual(self.run_it([finding("a")], keep, today=TODAY + datetime.timedelta(30))[1], ["a"])

    def test_note_of_affected_is_not_public(self):
        f = finding("a")
        self.run_it([f], answer=("affected", "how to do it"))
        self.assertEqual(f["ai"], {"verdict": "affected", "date": "2026-12-23"})

    def test_changed_finding_over_the_limit_shows_no_old_answer(self):
        keep, _ = self.run_it([finding("a")])
        f = finding("a", detail="new range")
        self.run_it([f], keep, limit=0)
        self.assertNotIn("ai", f)

    def test_errors_dont_stop_the_feed(self):
        def broken(f):
            raise OSError("quota")
        fs = [finding(str(i)) for i in range(9)]
        keep, asked, failed = assess(fs, {}, "facts", broken, TODAY, 10)
        self.assertEqual((keep, asked, failed), ({}, 3, 3))


if __name__ == "__main__":
    unittest.main()
