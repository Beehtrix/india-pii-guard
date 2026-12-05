# frozen_string_literal: true

# Purpose: Tests the GSTIN check character.

require "minitest/autorun"
require "india_pii_guard"

class GstinCheckTest < Minitest::Test
  G = IndiaPiiGuard::GstinCheck

  def test_check_char_for_synthetic_numbers
    assert_equal "B", G.check_char("27ABCPE1234F1Z")
    assert_equal "6", G.check_char("29ABCPE1234F2Z")
  end

  def test_valid
    assert G.valid?("27ABCPE1234F1ZB")
    refute G.valid?("27ABCPE1234F1Z5"), "wrong check character"
    refute G.valid?("27abcpe1234f1zb"), "callers upcase first"
    refute G.valid?("27ABCPE1234F1Z")
    refute G.valid?("")
  end

  def test_check_char_rejects_bad_input
    assert_raises(ArgumentError) { G.check_char("27ABCPE1234F1") }
    assert_raises(ArgumentError) { G.check_char("27ABCPE1234F1-") }
  end
end
