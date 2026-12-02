FROM php:8.4-fpm-bookworm

# System dependencies for Laravel (PostgreSQL, intl, zip) and Python PDF extraction
RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    unzip \
    libpq-dev \
    libicu-dev \
    libzip-dev \
    libxml2-dev \
    python3 \
    python3-venv \
    python3-pip \
    poppler-utils \
    tesseract-ocr \
    && docker-php-ext-install -j"$(nproc)" \
        pdo_pgsql \
        pgsql \
        bcmath \
        intl \
        zip \
        pcntl \
        opcache \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && rm -rf /var/lib/apt/lists/*

# Composer 2
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Python extraction virtual environment
RUN python3 -m venv /opt/extractor-venv \
    && /opt/extractor-venv/bin/pip install --no-cache-dir --upgrade pip \
    && /opt/extractor-venv/bin/pip install --no-cache-dir \
        pymupdf==1.25.5 \
        pdfplumber==0.11.6 \
        pytesseract==0.3.13 \
        pillow==11.2.1

RUN /opt/extractor-venv/bin/pip install --no-cache-dir pytest==8.3.5

ENV EXTRACTOR_PYTHON=/opt/extractor-venv/bin/python

RUN groupmod -g 1000 www-data && usermod -u 1000 -g 1000 www-data

COPY docker/php/uploads.ini /usr/local/etc/php/conf.d/99-banklens.ini

WORKDIR /var/www/backend
