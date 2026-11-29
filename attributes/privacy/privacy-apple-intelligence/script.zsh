#!/bin/zsh
# Device-scope restrictions only, so this works without a signed-in user.
f="/Library/Managed Preferences/com.apple.applicationaccess.plist"
typeset -a keys=(allowWritingTools "Writing Tools" allowMailSummary "Mail summaries" allowNotesTranscriptionSummary "Notes summaries"
  allowExternalIntelligenceIntegrations "ChatGPT extension" allowExternalIntelligenceIntegrationsSignIn "ChatGPT sign-in" allowGenmoji "Genmoji"
  allowImagePlayground "Image Playground")
typeset -a off=()
for k label in "${keys[@]}"; do
  [[ -f "$f" ]] && [[ "$(/usr/bin/defaults read "$f" "$k" 2>/dev/null)" == 0 ]] && off+=("$label")
done
(( ${#off} )) && echo "Restricted: ${(j:, :)off}" || echo "Not restricted"
