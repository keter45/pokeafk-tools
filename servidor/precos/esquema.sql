-- Base compartilhada de vendas (Cloudflare D1). Aplicada uma vez, ao criar o banco.
-- Um id pode ter mais de uma versão (`versao` = resumo dos valores): vale a que mais conexões confirmaram.
CREATE TABLE IF NOT EXISTS vendas (
  id TEXT NOT NULL,
  versao TEXT NOT NULL,
  dex INTEGER NOT NULL,
  forma TEXT NOT NULL,
  shiny INTEGER NOT NULL,
  em INTEGER NOT NULL,
  ouro INTEGER NOT NULL,
  gemas INTEGER NOT NULL,
  iv INTEGER NOT NULL,
  nivel INTEGER NOT NULL,
  boost INTEGER NOT NULL,
  estrela INTEGER NOT NULL,
  ivs TEXT,
  votos INTEGER NOT NULL DEFAULT 0,
  criada INTEGER NOT NULL,
  PRIMARY KEY (id, versao)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS vendas_dex ON vendas (dex, em DESC);
CREATE INDEX IF NOT EXISTS vendas_em ON vendas (em DESC);

-- Um voto por conexão em cada venda. `conexao` é um código embaralhado com segredo, não o IP.
CREATE TABLE IF NOT EXISTS votos (
  id TEXT NOT NULL,
  conexao TEXT NOT NULL,
  versao TEXT NOT NULL,
  PRIMARY KEY (id, conexao)
) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS conta_voto AFTER INSERT ON votos BEGIN
  UPDATE vendas SET votos = votos + 1 WHERE id = NEW.id AND versao = NEW.versao;
END;
