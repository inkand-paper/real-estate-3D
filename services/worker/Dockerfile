FROM python:3.12-slim

RUN useradd --create-home --shell /bin/bash worker
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
USER worker

CMD ["python", "-m", "stage_b_parametric", "--help"]
