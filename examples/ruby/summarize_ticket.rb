# frozen_string_literal: true

# Purpose: Ruby example: mask a support ticket, send only the masked text to an LLM, and unmask the
#   reply. Which LLM and all its settings come from environment variables or examples/.env.
#
# Run from the repository root:
#   ruby examples/ruby/summarize_ticket.rb --llm offline # offline stand-in, no account needed
#   ruby examples/ruby/summarize_ticket.rb --llm groq    # needs GROQ_API_KEY
#   ruby examples/ruby/summarize_ticket.rb --llm claude  # needs `gem install anthropic` + Claude credentials
# All settings: examples/.env.example. The library itself never reads the environment.

require "json"
require "net/http"

$LOAD_PATH.unshift(File.expand_path("../../ruby/lib", __dir__)) # use this repo; with the gem installed, drop this line
require "india_pii_guard"

# examples/.env, if present. Variables already set in the shell win over the file.
env_file = File.expand_path("../.env", __dir__)
if File.exist?(env_file)
  File.foreach(env_file) do |line|
    next if line.strip.empty? || line.lstrip.start_with?("#")

    key, value = line.chomp.split("=", 2)
    ENV[key.strip] ||= value.to_s.strip.delete_prefix('"').delete_suffix('"') if key && !key.strip.empty?
  end
end

PROVIDERS = %w[offline groq claude xai].freeze
OPENAI_COMPATIBLE = {
  # base_url is each API's official address (override with <PREFIX>_BASE_URL). There is no default model.
  "groq" => { name: "Groq", prefix: "GROQ", base_url: "https://api.groq.com/openai/v1", key_url: "console.groq.com/keys" },
  "xai" => { name: "xAI Grok", prefix: "XAI", base_url: "https://api.x.ai/v1", key_url: "console.x.ai" }
}.freeze

def setting(name, default = nil)
  value = ENV[name].to_s.strip
  value.empty? ? default : value
end

def required(name, hint)
  setting(name) or abort "#{name} is required (#{hint}). See examples/.env.example."
end

def positive_int(name, required: false)
  value = setting(name)
  return required ? abort("#{name} is required (a positive whole number). See examples/.env.example.") : nil unless value

  Integer(value, 10).tap { |n| raise ArgumentError unless n.positive? }
rescue ArgumentError
  abort "#{name} must be a positive whole number (got #{value.inspect})"
end

def detector_choice
  only = setting("PII_GUARD_ONLY")&.split(",")&.map(&:strip)
  except = setting("PII_GUARD_EXCEPT")&.split(",")&.map(&:strip)
  { only: only, except: except }.compact
end

i = ARGV.index("--llm")
LLM = (i ? ARGV[i + 1] : setting("PII_GUARD_LLM")).to_s.downcase
abort "Choose an LLM: set PII_GUARD_LLM or pass --llm (#{PROVIDERS.join(", ")}). See examples/.env.example." if LLM.empty?
abort "--llm / PII_GUARD_LLM must be one of #{PROVIDERS.join(", ")} (got #{LLM.inspect})" unless PROVIDERS.include?(LLM)
TIMEOUT = positive_int("LLM_TIMEOUT_MS")&.then { |ms| ms / 1000.0 } # unset: the HTTP client's own limit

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

def ask_claude(user_text)
  require "anthropic"
  model = required("CLAUDE_MODEL", "for example claude-opus-5-5")
  max_tokens = positive_int("CLAUDE_MAX_TOKENS", required: true)
  effort = setting("CLAUDE_EFFORT") # unset: not sent
  client = TIMEOUT ? Anthropic::Client.new(timeout: TIMEOUT) : Anthropic::Client.new # ANTHROPIC_API_KEY or `ant auth login`
  message = client.messages.create(
    model: model.to_sym,
    max_tokens: max_tokens,
    system_: [{ type: "text", text: SYSTEM_PROMPT }],
    messages: [{ role: "user", content: user_text }],
    **(effort ? { output_config: { effort: effort.to_sym } } : {})
  )
  abort "Claude declined: #{message.stop_details&.explanation}" if message.stop_reason == :refusal
  warn "(Claude's reply was cut off: raise CLAUDE_MAX_TOKENS.)" if message.stop_reason == :max_tokens
  message.content.select { |block| block.type == :text }.map(&:text).join
rescue Anthropic::Errors::AuthenticationError
  abort "No Claude credentials. Run `ant auth login` or set ANTHROPIC_API_KEY."
rescue Anthropic::Errors::RateLimitError
  abort "Rate limited by the Claude API. Try again in a minute."
rescue Anthropic::Errors::APIStatusError => e
  abort "Claude API error (#{e.type}): #{e.message}"
end

def ask_openai_compatible(provider, user_text, attempt: 1)
  p = OPENAI_COMPATIBLE.fetch(provider)
  key_name = "#{p[:prefix]}_API_KEY"
  key = required(key_name, "create one at #{p[:key_url]}")
  uri = URI("#{setting("#{p[:prefix]}_BASE_URL", p[:base_url]).chomp("/")}/chat/completions")
  body = {
    model: required("#{p[:prefix]}_MODEL", "any chat model the provider lists"),
    max_completion_tokens: positive_int("#{p[:prefix]}_MAX_TOKENS", required: true),
    messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: user_text }]
  }
  body[:temperature] = Float(setting("#{p[:prefix]}_TEMPERATURE")) if setting("#{p[:prefix]}_TEMPERATURE")
  body[:reasoning_effort] = setting("#{p[:prefix]}_REASONING_EFFORT") if setting("#{p[:prefix]}_REASONING_EFFORT")

  request = Net::HTTP::Post.new(uri, "Authorization" => "Bearer #{key}", "Content-Type" => "application/json")
  request.body = JSON.generate(body)
  response = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", **(TIMEOUT ? { read_timeout: TIMEOUT } : {})) do |http|
    http.request(request)
  end

  case response.code.to_i
  when 200
    choice = JSON.parse(response.body).dig("choices", 0)
    warn "(#{p[:name]}'s reply was cut off: raise #{p[:prefix]}_MAX_TOKENS.)" if choice["finish_reason"] == "length"
    choice.dig("message", "content").to_s
  when 429
    abort "#{p[:name]} rate limit reached again. Wait a minute and retry." if attempt > 1
    wait = [response["retry-after"].to_i.nonzero? || 10, 60].min
    warn "(#{p[:name]} rate limit reached; retrying in #{wait}s.)"
    sleep wait
    ask_openai_compatible(provider, user_text, attempt: 2)
  when 401, 403 then abort "#{p[:name]} rejected the key (HTTP #{response.code}). Check #{key_name}."
  else abort "#{p[:name]} error HTTP #{response.code}: #{response.body}"
  end
rescue ArgumentError
  abort "#{p[:prefix]}_TEMPERATURE must be a number"
end

# Offline stand-in: answers the way a model would, using only the placeholders it was shown.
def stand_in_model(masked_ticket)
  tokens = masked_ticket.scan(/\[[A-Z]+_\d+\]/).uniq
  "Customer with PAN #{tokens.grep(/PAN/).first} reports a stuck loan application and asks for a " \
    "call back on #{tokens.grep(/PHONE/).first} or an email to #{tokens.grep(/EMAIL/).first}. " \
    "Salary account branch: #{tokens.grep(/IFSC/).first}."
end

result = IndiaPiiGuard.mask(TICKET, **detector_choice)
puts "1. Masked text (this is all the model sees):\n\n#{result.text}"
puts "   Found: #{result.counts}\n\n"

user_text = "Summarise this ticket:\n\n#{result.text}"
reply =
  case LLM
  when "claude" then ask_claude(user_text)
  when "offline" then stand_in_model(result.text)
  else ask_openai_compatible(LLM, user_text)
  end
puts "2. Model reply (#{LLM}), still masked:\n\n#{reply}\n\n"

puts "3. Reply with real values restored, for your own screen only:\n\n#{IndiaPiiGuard.unmask(reply, result.vault)}"
