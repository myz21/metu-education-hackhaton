FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
 && python -c "import nltk; nltk.download('punkt'); nltk.download('punkt_tab')"
COPY main.py .
# Warm up analyzer at build time so first request is fast
RUN python -c "import zeyrek; zeyrek.MorphAnalyzer().lemmatize('kitaplar')"
EXPOSE 8001
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001"]
