# frozen_string_literal: true

# Purpose: Public entry point of the gem: loads every part and defines IndiaPiiGuard.mask and
#   IndiaPiiGuard.unmask.

require_relative "india_pii_guard/version"
require_relative "india_pii_guard/verhoeff"
require_relative "india_pii_guard/gstin_check"
require_relative "india_pii_guard/digits"
require_relative "india_pii_guard/detectors"
require_relative "india_pii_guard/configuration"
require_relative "india_pii_guard/vault"
require_relative "india_pii_guard/guard"

# Mask Indian PII before text reaches an LLM, then restore it in the response.
#
#   result = IndiaPiiGuard.mask("PAN ABCPE1234F")
#   result.text                                   # => "PAN [PAN_1]"
#   IndiaPiiGuard.unmask(llm_reply, result.vault) # real values back
module IndiaPiiGuard
  # only: / except: choose detectors by name for this call, for example only: [:pan].
  def self.mask(text, vault: Vault.new, detectors: nil, only: nil, except: nil)
    Guard.new(detectors: detectors, only: only, except: except).mask(text, vault: vault)
  end

  def self.unmask(text, vault)
    vault.restore(text)
  end
end
