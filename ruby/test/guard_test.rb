# frozen_string_literal: true

# Purpose: Tests mask and unmask beyond the shared cases: vault reuse, counts, choosing detectors,
#   and custom detectors that mask only a named `value` group.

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

  # A keyword detector: only the number is masked, "policy no." stays as context.
  POLICY = IndiaPiiGuard::Detector.new(
    type: "POLICY",
    pattern: /policy no\.? ?(?<value>P\d{6})(?!\d)/i,
    normalize: ->(v) { v.upcase }
  )

  def test_value_group_masks_only_the_group_and_keeps_the_keyword
    result = IndiaPiiGuard.mask("Policy no. P123456 renewed", detectors: [POLICY])
    assert_equal "Policy no. [POLICY_1] renewed", result.text
    assert_equal "Policy no. P123456 renewed", IndiaPiiGuard.unmask(result.text, result.vault)
  end

  def test_value_group_leaves_the_number_alone_without_its_keyword
    assert_equal "Order P123456 shipped", IndiaPiiGuard.mask("Order P123456 shipped", detectors: [POLICY]).text
  end

  def test_value_group_gives_the_same_value_one_placeholder
    result = IndiaPiiGuard.mask("policy no P123456, Policy no. p123456", detectors: [POLICY])
    assert_equal "policy no [POLICY_1], Policy no. [POLICY_1]", result.text
  end

  def test_value_group_that_did_not_take_part_is_skipped
    optional = IndiaPiiGuard::Detector.new(type: "POLICY", pattern: /policy(?: no\. (?<value>P\d{6}))?/i)
    assert_equal "policy pending", IndiaPiiGuard.mask("policy pending", detectors: [optional]).text
  end

  def test_value_group_works_next_to_built_in_detectors
    result = IndiaPiiGuard.mask("PAN ABCPE1234F, policy no. P123456", detectors: [IndiaPiiGuard::Detectors::PAN, POLICY])
    assert_equal "PAN [PAN_1], policy no. [POLICY_1]", result.text
  end

  def test_value_group_reads_indian_script_digits
    result = IndiaPiiGuard.mask("policy no. P१२३४५६", detectors: [POLICY])
    assert_equal "policy no. [POLICY_1]", result.text
    assert_equal "policy no. P१२३४५६", IndiaPiiGuard.unmask(result.text, result.vault)
  end
end
