"""Odds-logic additions: tickets-left range, free-ticket return, top-prize range."""
import unittest

from smart_score import game_metrics, score


def raw(cost, odds, tiers, gid=1):
    return {"Id": gid, "GameName": "T", "Cost": cost, "OverallOdds": f"1 in {odds}",
            "Prizes": [{"PrizeAmount": label, "TotalPrizesNumber": t, "PrizesRemainingNumber": r} for label, t, r in tiers]}


class OddsLogic(unittest.TestCase):
    def test_published_odds_flag_and_unchanged_any_prize(self):
        m = game_metrics(raw(5, 4.0, [("$1,000", 10, 5), ("$5", 100, 40)]))
        self.assertTrue(m["p_any_is_published"])
        self.assertAlmostEqual(m["p_any"], 0.25)

    def test_range_brackets_the_all_tier_estimate(self):
        # all-tier: 45 left of 110 winners; small tier ($5 <= ticket $5): 40 of 100
        m = game_metrics(raw(5, 4.0, [("$1,000", 10, 5), ("$5", 100, 40)]))
        self.assertEqual(m["est_remaining"], round(4.0 * 45))
        self.assertEqual(m["est_remaining_low"], 176)   # small tier: 4*110*0.4 = 176 vs all-tier 180
        self.assertLessEqual(m["est_remaining_low"], m["est_remaining"])
        self.assertGreaterEqual(m["est_remaining_high"], m["est_remaining"])

    def test_no_small_tier_means_no_range(self):
        m = game_metrics(raw(5, 4.0, [("$1,000", 10, 5), ("$50", 100, 40)]))
        self.assertEqual(m["est_remaining_low"], m["est_remaining_high"])

    def test_free_ticket_second_number_is_labeled_assumption(self):
        m = game_metrics(raw(5, 4.0, [("$1,000", 10, 5), ("$5 FREE TICKET", 100, 40)]))
        self.assertTrue(m["rtp_is_floor"])
        self.assertGreater(m["rtp_with_free"], m["rtp"])
        self.assertEqual(m["free_ticket_assumed_value"], 5)

    def test_no_free_ticket_no_second_number(self):
        m = game_metrics(raw(5, 4.0, [("$1,000", 10, 5), ("$5", 100, 40)]))
        self.assertIsNone(m["rtp_with_free"])

    def test_top_prize_range_only_when_one_to_three_left(self):
        few = game_metrics(raw(5, 4.0, [("$1,000", 10, 1), ("$5", 100, 40)]))
        self.assertEqual(len(few["top_one_in_range"]), 2)
        self.assertLess(few["top_one_in_range"][0], few["top_one_in"])
        self.assertGreater(few["top_one_in_range"][1], few["top_one_in"])
        many = game_metrics(raw(5, 4.0, [("$1,000", 10, 6), ("$5", 100, 40)]))
        self.assertIsNone(many["top_one_in_range"])

    def test_score_unchanged_by_new_fields(self):
        m = game_metrics(raw(5, 4.0, [("$1,000", 10, 5), ("$5", 100, 40)]))
        s = score(m)
        self.assertIn(s["verdict"], {"best", "good", "fair", "skip"})


if __name__ == "__main__":
    unittest.main()
