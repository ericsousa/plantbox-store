-- PlantBox Store - Dados iniciais (Seed)
-- Insere os 6 produtos iniciais do catálogo (evita duplicatas se rodado mais de uma vez)

INSERT INTO produtos (nome, preco, imagem_url, estoque)
SELECT v.nome, v.preco, v.imagem_url, v.estoque
FROM (
  VALUES
    ('Samambaia', 29.90, 'https://placehold.co/300x200?text=Samambaia', 12),
    ('Suculenta', 14.90, 'https://placehold.co/300x200?text=Suculenta', 30),
    ('Jiboia', 24.90, 'https://placehold.co/300x200?text=Jiboia', 8),
    ('Orquídea', 69.90, 'https://placehold.co/300x200?text=Orquidea', 5),
    ('Cacto', 19.90, 'https://placehold.co/300x200?text=Cacto', 20),
    ('Espada-de-São-Jorge', 39.90, 'https://placehold.co/300x200?text=Espada', 15)
) AS v(nome, preco, imagem_url, estoque)
WHERE NOT EXISTS (
  SELECT 1 FROM produtos p WHERE p.nome = v.nome
);

-- Depois que o primeiro usuário for cadastrado via POST /api/auth/cadastro,
-- promova-o para administrador rodando:
-- UPDATE usuarios SET role = 'admin' WHERE email = 'admin@plantbox.com';
