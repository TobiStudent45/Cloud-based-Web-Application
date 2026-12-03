-- Orders service: own database. Runs on first start with an empty MySQL volume.
-- File must stay UTF-8, otherwise the mysql client reads it as latin1 and breaks umlauts.
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS orders CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON orders.* TO 'hhzadmin'@'%';
FLUSH PRIVILEGES;

USE orders;

CREATE TABLE IF NOT EXISTS orders (
  id            CHAR(36)         PRIMARY KEY            COMMENT 'UUID',
  customer_name VARCHAR(120)     NOT NULL,
  email         VARCHAR(160)     NOT NULL,
  phone         VARCHAR(40)      NULL,
  street        VARCHAR(160)     NOT NULL,
  postal_code   VARCHAR(20)      NOT NULL,
  city          VARCHAR(100)     NOT NULL,
  country       VARCHAR(80)      NOT NULL,
  total_cents   BIGINT UNSIGNED  NOT NULL               COMMENT 'Gesamtsumme in Cent',
  created_at    TIMESTAMP        DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  order_id         CHAR(36)         NOT NULL,
  item_type        VARCHAR(20)      NOT NULL            COMMENT 'z. B. merchandise, configuration',
  title            VARCHAR(200)     NOT NULL,
  details          JSON             NULL                COMMENT 'z. B. productId, size',
  unit_price_cents BIGINT UNSIGNED  NOT NULL,
  quantity         INT              NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);
