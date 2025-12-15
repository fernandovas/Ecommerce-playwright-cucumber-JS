# language: pt
Funcionalidade: Compra básica em e-commerce

  @smoke @indispensavel
  Cenário: Buscar um produto e abrir a página de detalhes
    Dado que estou na página inicial
    Quando pesquiso por um produto existente
    Então vejo resultados de busca
    Quando abro a página de detalhes do primeiro resultado
    Então vejo informações essenciais do produto

  @smoke @indispensavel
  Cenário: Adicionar produto ao carrinho a partir da página de detalhes
    Dado que estou na página de detalhes de um produto disponível
    Quando seleciono uma variação obrigatória quando existir
    E adiciono o produto ao carrinho
    Então vejo o produto no carrinho com preço e quantidade

  @indispensavel
  Cenário: Atualizar quantidade no carrinho recalcula totais
    Dado que estou na página de detalhes de um produto disponível
    Quando seleciono uma variação obrigatória quando existir
    E adiciono o produto ao carrinho
    Então vejo o produto no carrinho com preço e quantidade
    Quando altero a quantidade para 2
    Então o total do item é recalculado
 

  @indispensavel
  Cenário: Remover item do carrinho atualiza o estado do carrinho
    Dado que estou na página de detalhes de um produto disponível
    Quando seleciono uma variação obrigatória quando existir
    E adiciono o produto ao carrinho
    Então vejo o produto no carrinho com preço e quantidade
    Quando removo o produto do carrinho
    Então vejo o carrinho vazio

  @smoke @indispensavel
  Cenário: Avançar do carrinho para o checkout sem finalizar a compra
    Dado que estou na página de detalhes de um produto disponível
    Quando seleciono uma variação obrigatória quando existir
    E adiciono o produto ao carrinho 2
    Então vejo o campo de e-mail do checkout

  @only @indispensavel
  Cenário: Aplicar cupom inválido exibe mensagem de erro
    Dado que estou na página de detalhes de um produto disponível
    Quando seleciono uma variação obrigatória quando existir
    Quando adiciono o produto ao carrinho apenas
    Quando aplico um cupom inválido
    Então vejo uma mensagem informando que o cupom é inválido


  @only @indispensavel
  Cenário: Persistência do carrinho após recarregar a página
    Dado que estou na página de detalhes de um produto disponível
    Quando seleciono uma variação obrigatória quando existir
    E adiciono o produto ao carrinho
    Então vejo o produto no carrinho com preço e quantidade
