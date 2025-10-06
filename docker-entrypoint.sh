#!/bin/sh

# Crear archivo env-config.js con las variables de entorno
cat <<EOF > /usr/share/nginx/html/env-config.js
window._env_ = {
  REACT_APP_SUPABASE_URL: "$REACT_APP_SUPABASE_URL",
  REACT_APP_SUPABASE_ANON_KEY: "$REACT_APP_SUPABASE_ANON_KEY"
}
EOF

# Ejecutar el comando original
exec "$@"