# frozen_string_literal: true

# Purpose: Ruby example: mask a support ticket, send only the masked text to an LLM, and unmask the
#   reply.
#
# Run from the repository root:
#   ruby examples/ruby/summarize_ticket.rb          # offline: a stand-in model, no account needed
#   ruby examples/ruby/summarize_ticket.rb --live   # real call to Claude (gem install anthropic,
#                                                   #   then `ant auth login` or set ANTHROPIC_API_KEY)

$LOAD_PATH.unshift(File.expand_path("../../ruby/lib", __dir__)) # use this repo; with the gem installed, drop this line
require "india_pii_guard"

# Synthetic data only. None of these numbers belong to a real person.
TICKET = <<~TEXT
  Hi, I'm Ravi. My loan application is stuck. PAN ABCPE1234F, Aadhaar 2345 6789 0124.
  Please call me on +91 98765 43210 or mail ravi.kumar@example.com.
  Salary goes to HDFC0001234. Our firm's GSTIN is 27ABCPE1234F1ZB.
TEXT

SYSTEM_PROMPT = <<~TEXT
  You summarise customer support tickets for a loan operations team in two or three sentences.
  The ticket may contain placeholders such as [PAN_1] or [PHONE_1]. Keep them exactly as written.
TEXT

def ask_claude(masked_ticket)
  require "anthropic"
  client = Anthropic::Client.new # reads ANTHROPIC_API_KEY or an `ant auth login` profile
  message = client.messages.create(
    model: :"claude-opus-5-5",
    max_tokens: 16_000,
    system_: [{ type: "text", text: SYSTEM_PROMPT }],
    messages: [{ role: "user", content: "Summarise this ticket:\n\n#{masked_ticket}" }]
  )
  if message.stop_reason == :refusal
    abort "The model declined: #{message.stop_details&.explanation}"
  end
  message.content.select { |block| block.type == :text }.map(&:text).join
rescue Anthropic::Errors::AuthenticationError
  abort "No Claude credentials. Run `ant auth login` or set ANTHROPIC_API_KEY, or run without --live."
rescue Anthropic::Errors::RateLimitError
  abort "Rate limited by the API. Try again in a minute."
rescue Anthropic::Errors::APIStatusError => e
  abort "Claude API error (#{e.type}): #{e.message}"
end

# Offline stand-in: answers the way a model would, using only the placeholders it was shown.
def stand_in_model(masked_ticket)
  tokens = masked_ticket.scan(/\[[A-Z]+_\d+\]/).uniq
  "Customer with PAN #{tokens.grep(/PAN/).first} reports a stuck loan application and asks for a " \
    "call back on #{tokens.grep(/PHONE/).first} or an email to #{tokens.grep(/EMAIL/).first}. " \
    "Salary account branch: #{tokens.grep(/IFSC/).first}."
end

result = IndiaPiiGuard.mask(TICKET)
puts "1. Masked text (this is all the model sees):\n\n#{result.text}"
puts "   Found: #{result.counts}\n\n"

live = ARGV.include?("--live")
reply = live ? ask_claude(result.text) : stand_in_model(result.text)
puts "2. Model reply (#{live ? "Claude" : "offline stand-in"}), still masked:\n\n#{reply}\n\n"

puts "3. Reply with real values restored, for your own screen only:\n\n#{IndiaPiiGuard.unmask(reply, result.vault)}"
