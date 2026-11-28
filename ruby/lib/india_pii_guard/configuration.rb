# frozen_string_literal: true

# Purpose: App-wide defaults for which detectors run (IndiaPiiGuard.configure).

module IndiaPiiGuard
  # App-wide defaults for which detectors run, for example in a Rails initializer:
  #
  #   IndiaPiiGuard.configure { |c| c.except = [:gstin] }
  #
  # only: / except: passed to a single mask call replace these defaults for that call.
  class Configuration
    attr_reader :only, :except

    # Names are checked when they are set, so a typo fails at boot, not silently at runtime.
    def only=(names)
      Detectors.choose(only: names, except: except)
      @only = names
    end

    def except=(names)
      Detectors.choose(only: only, except: names)
      @except = names
    end

    def detectors
      Detectors.choose(only: only, except: except)
    end
  end

  def self.configuration
    @configuration ||= Configuration.new
  end

  def self.configure
    yield configuration
    configuration
  end

  def self.reset_configuration!
    @configuration = Configuration.new
  end
end
