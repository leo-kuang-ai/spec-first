# Rails Dev-Server Recipe

- **Signature:** `bin/dev` executable + `Gemfile`.
- **Command:** `bin/dev` (fallback `bundle exec bin/dev` on load-path errors; uses `overmind start -f Procfile.dev` if `overmind` is explicitly configured). Default port `3000` (`Procfile.dev` `web:` -> `config/puma.rb` -> `.env*`). Honor server-reported HTTPS URLs without assuming HTTP.
