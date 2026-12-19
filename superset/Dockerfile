ARG SUPERSET_VERSION=6.1.0
FROM apache/superset:${SUPERSET_VERSION}

USER root

# Build dependencies for mysqlclient (MySQLdb), used by existing mysql:// connections.
RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential default-libmysqlclient-dev pkg-config \
    && rm -rf /var/lib/apt/lists/*

# Drivers: PostgreSQL / MySQL (metadata + data), MSSQL data sources, Redis cache.
# Superset 4.1+ images run from a virtualenv at /app/.venv managed by uv.
RUN set -eux; \
    PKGS="psycopg2-binary mysqlclient pymysql pymssql redis flask-cors"; \
    if [ -x /app/.venv/bin/python ]; then \
      (command -v uv >/dev/null && uv pip install --python /app/.venv/bin/python $PKGS) \
      || (/app/.venv/bin/python -m ensurepip && /app/.venv/bin/python -m pip install --no-cache-dir $PKGS); \
    else \
      pip install --no-cache-dir $PKGS; \
    fi

COPY superset_config.py /app/pythonpath/superset_config.py
COPY docker-init.sh docker-start.sh cx_migrate.py /app/
# Strip Windows line endings (files edited on Windows) and make executable.
RUN sed -i 's/\r$//' /app/docker-init.sh /app/docker-start.sh /app/cx_migrate.py /app/pythonpath/superset_config.py \
    && chmod +x /app/docker-init.sh /app/docker-start.sh \
    && mkdir -p /app/cx_state && chown superset /app/cx_state && chmod 700 /app/cx_state

ENV SUPERSET_CONFIG_PATH=/app/pythonpath/superset_config.py

USER superset
