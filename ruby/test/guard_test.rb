# frozen_string_literal: true

# Purpose: Tests mask and unmask beyond the shared cases: vault reuse, counts, choosing detectors.

require "minitest/autorun"
require "india_pii_guard"

class GuardTest < Minitest::Test
  def test_one_vault_across_a_conversation_keeps_placeholders_stable
    vault = IndiaPiiGuard::Vault.new
    first = IndiaPiiGuard.mask("PAN ABCPE1234F", vault: vault)
    second = IndiaPiiGuard.mask("Aadhaar 234567890124, PAN ABCPE1234F", vault: vault)

    assert_equal "PAN [PAN_1]", first.text
    assert_equal "Aadhaar [AADHAAR_1], PAN [PAN_1]", second.text
    assert_equal 2, vault.size
  end

  def test_counts_by_type
    result = IndiaPiiGuard.mask("ABCPE1234F, XYZCA9876K, 234567890124")
    assert_equal({ "PAN" => 2, "AADHAAR" => 1 }, result.counts)
  end

  def test_choose_detectors
    result = IndiaPiiGuard.mask("ABCPE1234F 234567890124", detectors: [IndiaPiiGuard::Detectors::PAN])
    assert_equal "[PAN_1] 234567890124", result.text
  end

  def test_input_is_not_modified
    input = +"PAN ABCPE1234F"
    IndiaPiiGuard.mask(input)
    assert_equal "PAN ABCPE1234F", input
  end
end
