FROM python:3.12-slim

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE 1
ENV PYTHONUNBUFFERED 1

# Install system dependencies
RUN apt-get update && \
    apt-get install -y --no-install-recommends gcc libpq-dev && \
    rm -rf /var/lib/apt/lists/*

# Create work directory
WORKDIR /app

# Copy requirements and install
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy project files
COPY backend/ ./backend/
COPY scripts/ ./scripts/

# Expose the port Django will run on
EXPOSE 8000

# Start Redis (optional if external) and Django
CMD ["bash", "-c", "./scripts/start-redis.sh && python backend/manage.py migrate && python backend/manage.py runserver 0.0.0.0:8000"]
