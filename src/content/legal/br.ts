/** Portuguese (Brazil) legal texts. Same sections and order as en.ts. */
import { COMPANY as C } from "@/lib/company";
import type { LegalTexts } from "./types";

const mail = `[${C.email}](mailto:${C.email})`;

export const br: LegalTexts = {
  updatedLabel: "Última atualização",
  contents: "Nesta página",
  draft: "**Versão provisória.** Este texto ainda precisa ser revisado por advogados em Portugal, na África do Sul, na Austrália e no Brasil antes do lançamento.",
  pages: {
    privacy: {
      title: "Política de Privacidade",
      description: "Quais dados pessoais a Travelfolio coleta, para quê, quem os recebe, por quanto tempo os guardamos e quais são seus direitos.",
      intro: [
        "Esta política explica o que a Travelfolio faz com seus dados pessoais quando você usa este site ou compra de nós.",
        { list: [
          "Usamos seus dados para planejar sua viagem, cobrar nossa taxa de planejamento, emitir sua fatura e responder a você.",
          "Não vendemos seus dados e não usamos cookies de publicidade nem de rastreamento.",
          "Nunca vemos o número completo do seu cartão e nunca pedimos o número do seu passaporte.",
          "Você pode pedir uma cópia dos seus dados, ou pedir que os apaguemos, a qualquer momento.",
        ] },
      ],
      sections: [
        { id: "who", title: "Quem é o responsável", body: [
          `A Travelfolio é operada pela **${C.name}**, ${C.addressPt}, número fiscal português (NIF) ${C.taxNumber}. Somos nós que decidimos como seus dados são usados, o que faz de nós o "controlador" nos termos do Regulamento Geral sobre a Proteção de Dados da UE (GDPR) e a "responsible party" nos termos da lei sul-africana de proteção de dados pessoais (POPIA).`,
          `Para qualquer dúvida sobre seus dados, escreva para ${mail}.`,
        ] },
        { id: "what", title: "O que coletamos e para quê", body: [
          "A maior parte destes dados é fornecida por você. O endereço de cobrança e o país do cartão são enviados pela Stripe, nossa empresa de pagamentos, depois que você paga.",
          { head: ["Dados", "Para que usamos", "Base legal (GDPR)"], rows: [
            ["**Sua viagem**: cidades, datas, orçamento, classe, tipo e nível de hospedagem, número de adultos, idade das crianças, tipo de viagem, motivo da viagem, opções de aluguel de carro e idade do motorista principal", "Verificar seu orçamento e criar seu Plano de viagem", "Procedimentos preliminares ao contrato, a seu pedido, e contrato"],
            ["**Sua identificação**: nome, e-mail, nacionalidade do passaporte (e uma segunda, se você informar), país onde mora, idioma, preferências de viagem e observações que você escrever", "Criar seu Plano de viagem, preparar notas de entrada para sua nacionalidade e entrar em contato sobre sua compra", "Contrato"],
            ["**Lembrete**: seu e-mail, se você pedir que lembremos você de uma viagem que ainda não comprou", "Enviar um único e-mail 24 horas depois que você criar a viagem. Um link no e-mail encerra todos os lembretes", "Seu consentimento, que você pode retirar a qualquer momento"],
            ["**Somente na Reserva Assistida**: número de telefone, melhor horário para ligar e anotações das nossas ligações", "Ligar para você e orientar suas reservas", "Contrato"],
            ["**Dados da fatura**: nome, endereço e número fiscal para a fatura, se você informar", "Emitir sua fatura. Um número de IVA da UE também é verificado no serviço VIES da UE", "Obrigação legal"],
            ["**Pagamento**: valor, data, referência do pagamento, reembolsos, o que você aceitou no pagamento, sua resposta se propusermos uma concessão e sua comunicação, se cancelar", "Confirmar sua compra, provar o que foi combinado, manter nossa contabilidade e fazer reembolsos", "Contrato e obrigação legal"],
            ["**Prova do seu país**: o país que você informa, o endereço de cobrança, o país do seu cartão e seu endereço de internet (IP), com o país a que pertence", "Cobrar o IVA correto e comprová-lo às autoridades fiscais", "Obrigação legal"],
            ["**Dados técnicos**: seu endereço de internet e dados básicos de cada acesso", "Mostrar o site, mantê-lo seguro, impedir abusos e escolher o idioma na primeira visita", "Nosso interesse legítimo em ter um site seguro e funcionando"],
            ["**Contagem de visitas**: totais diários de visitas por país, verificações de orçamento, destinos e o anúncio ou site de origem", "Entender o que funciona. São apenas totais e não identificam ninguém", "Depois de contados, não são dados pessoais"],
          ] },
          "Os dados marcados como obrigatórios nos nossos formulários são necessários para criar seu Plano de viagem, receber o pagamento ou cumprir regras fiscais. Sem eles, não podemos vender um Plano de viagem a você. Os demais são opcionais.",
          "**Não escreva nas observações dados de saúde, números de passaporte nem dados de cartão.** Se você nos disser que precisa de acesso sem degraus, usamos essa informação apenas para planejar sua viagem.",
          "Se você viajar com outras pessoas, perguntamos apenas quantos são os adultos e a idade das crianças, não os nomes. Não inclua nas observações dados de outras pessoas sem que elas concordem.",
        ] },
        { id: "ai", title: "Planejamento automático e IA", body: [
          "Nosso software cria e verifica seu Plano de viagem automaticamente. Quando usamos IA para o roteiro dia a dia e as notas de entrada, enviamos ao fornecedor de IA sua viagem, a idade dos viajantes, a nacionalidade, as preferências de viagem e as observações que você escreveu. Não enviamos seu nome, e-mail, número de telefone nem dados de pagamento.",
          "Isso não gera decisões com efeitos jurídicos, ou efeitos graves semelhantes, sobre você. É sempre você quem escolhe o que reservar, e você pode pedir que uma pessoa analise qualquer resultado.",
        ] },
        { id: "sharing", title: "Quem recebe seus dados", body: [
          "Compartilhamos com cada empresa ou órgão apenas o necessário para sua tarefa. Quem está envolvido depende da sua viagem e da sua compra.",
          { head: ["Quem", "Para quê", "O que recebe"], rows: [
            ["**Render** (EUA), com servidores em Frankfurt, na Alemanha, e **Cloudflare**, usada pela Render", "Hospedar o site e guardar seus dados", "Tudo o que está guardado no site e dados técnicos, como seu endereço de internet"],
            ["**Stripe**", "Receber pagamentos e fazer reembolsos", "Seu e-mail, o valor, um número de pedido e os dados do cartão e de cobrança que você digitar na página da Stripe. Se você pagar com Pix, também seu CPF, e o pagamento é processado pela Ebanx, parceira da Stripe. Consulte a [política de privacidade da Stripe](https://stripe.com/privacy)"],
            ["**Anthropic**", "IA para o roteiro dia a dia e as notas de entrada", "Os dados da viagem indicados acima, sem seu nome nem seus contatos"],
            ["**Duffel** (Reino Unido)", "Preços de voos", "Trajeto, datas, classe, número de adultos e idade das crianças. Sem nomes nem contatos"],
            ["**Google Maps**", "Tempos de trajeto", "Apenas nomes de cidades"],
            ["**Nossa central de atendimento na África do Sul**", "Ligações da Reserva Assistida, se você comprar esse serviço", "Nome, número de telefone, país e Plano de viagem. Não recebe seu e-mail, a nacionalidade, as observações nem os pagamentos"],
            ["**Software de faturamento**", "Emitir faturas", "Nome, e-mail, dados da fatura e o que você comprou"],
            ["**Xneelo** (África do Sul)", "Nosso e-mail", "As mensagens entre você e nós, com seu nome, seu e-mail e o que consta nelas sobre sua compra"],
            ["**Autoridades fiscais e o serviço VIES da UE**", "Obrigações fiscais", "Registros de faturas e de IVA, ou o número de IVA que será verificado"],
          ] },
          "Também podemos informar dados a tribunais, autoridades ou consultores quando a lei exigir ou para nos defendermos em um processo. Se o negócio passar para outra empresa, seus dados podem ir junto com a mesma proteção, e avisaremos antes.",
          "Quando você segue um link para uma companhia aérea, um hotel ou um site de reservas, vale a política de privacidade dessa empresa. Nossos links podem incluir as cidades, as datas e o número de viajantes, para que a busca já apareça preenchida, mas não seu nome nem seus contatos.",
        ] },
        { id: "transfers", title: "Dados fora da UE", body: [
          "Os dados do site ficam guardados na Alemanha. Algumas das empresas acima estão fora do Espaço Econômico Europeu ou podem tratar dados fora dele:",
          { list: [
            "**Estados Unidos** (Render, Cloudflare e, em alguns casos, Stripe e Anthropic): os dados são protegidos pelo Quadro de Privacidade de Dados UE-EUA (Data Privacy Framework), quando a empresa é certificada, ou pelas cláusulas contratuais padrão da UE.",
            "**Reino Unido** (Duffel): a Comissão Europeia decidiu que o Reino Unido protege adequadamente os dados pessoais.",
            "**África do Sul** (Xneelo e central de atendimento): não existe uma decisão desse tipo para a África do Sul. As condições de tratamento de dados da Xneelo a obrigam a cumprir o GDPR e a POPIA. Não daremos à central de atendimento acesso aos dados dos clientes enquanto não forem assinadas com ela as cláusulas contratuais padrão da UE.",
          ] },
          `Escreva para ${mail} se quiser saber mais sobre essas garantias ou receber uma cópia.`,
        ] },
        { id: "retention", title: "Por quanto tempo guardamos", body: [
          { head: ["Dados", "Por quanto tempo"], rows: [
            ["Viagens que você não pagou, com os dados que informou e o lembrete, se pediu um", "Apagadas 72 horas depois que você criar a viagem. Se um pagamento ainda estiver aberto ou a caminho, esperamos até ele terminar"],
            ["Planos de viagem que você pagou, com os dados que informou", "Até você pedir que os apaguemos, para que seu link continue funcionando"],
            ["Seu pedido para não receber mais lembretes", "Até você pedir que o retiremos. Guardamos seu e-mail em código, e não o próprio endereço"],
            ["Número de telefone e anotações das ligações", "Apagados 180 dias depois de concluída sua reserva assistida"],
            ["Prova do seu país, se você começou a pagar mas não concluiu", "Apagada com a viagem e, no máximo, após 7 dias"],
            ["Prova do seu país, se você pagou", "Dez anos civis completos após a venda, e depois é apagada"],
            ["Registros de pagamentos e faturas", "Pelo menos dez anos, por exigência da lei fiscal"],
            ["Cópias de segurança", "Cerca de 7 dias, por isso os dados apagados podem continuar nelas durante esse tempo"],
          ] },
        ] },
        { id: "rights", title: "Seus direitos", body: [
          "Você pode pedir que:",
          { list: [
            "enviemos uma cópia dos seus dados, a você ou a outra empresa, em um formato comum",
            "corrijamos seus dados",
            "apaguemos seus dados. Mesmo assim, precisamos guardar os registros de pagamentos, incluindo seu nome e a prova do país, pelo tempo exigido pela lei fiscal",
            "limitemos o uso deles, ou deixemos de usá-los quando nos baseamos no nosso interesse legítimo",
          ] },
          `Escreva para ${mail} a partir do e-mail com que fez a compra, para confirmarmos sua identidade. É gratuito e respondemos em até um mês. Se o pedido for complexo, a lei nos permite no máximo mais dois meses, e avisaremos se precisarmos deles.`,
          "Você também pode reclamar à autoridade de proteção de dados do país onde mora ou trabalha. Em Portugal, é a [CNPD](https://www.cnpd.pt), Av. D. Carlos I, 134, 1.º, 1200-651 Lisboa, geral@cnpd.pt.",
        ] },
        { id: "south-africa", title: "Se você estiver na África do Sul", body: [
          `Quando a POPIA se aplica, você tem os direitos que essa lei garante, incluindo o de consultar, corrigir ou apagar seus dados e o de se opor ao uso deles. Envie os pedidos ao nosso responsável pela informação (Information Officer) pelo e-mail ${mail}.`,
          "Seus dados ficam guardados na Alemanha e são tratados nos países indicados acima, sob leis ou contratos que os protegem.",
          "Você pode reclamar ao [Information Regulator](https://inforegulator.org.za), Woodmead North Office Park, 54 Maxwell Drive, Woodmead, Johannesburg, 2191, POPIAComplaints@inforegulator.org.za.",
        ] },
        { id: "australia", title: "Se você estiver na Austrália", body: [
          `Quando se aplica a lei de privacidade australiana (Privacy Act 1988), você tem os direitos que ela garante, incluindo o de consultar e corrigir suas informações. Escreva para ${mail} para exercê-los ou para reclamar.`,
          "Suas informações ficam guardadas na Alemanha e são tratadas nos países indicados acima, sob leis ou contratos que as protegem.",
          "Se você não ficar satisfeito(a) com nossa resposta, pode reclamar ao [Office of the Australian Information Commissioner](https://www.oaic.gov.au).",
        ] },
        { id: "brazil", title: "Se você estiver no Brasil", body: [
          `Quando se aplica a Lei Geral de Proteção de Dados (LGPD), somos o "controlador" e você tem os direitos que ela garante. Eles incluem saber se tratamos seus dados, consultá-los, corrigi-los, transferi-los ou apagá-los, e saber com quem os compartilhamos. Escreva para ${mail} para exercê-los.`,
          "Suas informações ficam guardadas na Alemanha e são tratadas nos países indicados acima, sob leis ou contratos que as protegem. O Brasil e a União Europeia reconhecem, cada um, que o outro protege adequadamente os dados pessoais.",
          "Você pode reclamar à [Autoridade Nacional de Proteção de Dados (ANPD)](https://www.gov.br/anpd).",
        ] },
        { id: "security", title: "Como protegemos seus dados", body: [
          "O site usa conexões criptografadas, cada pessoa da equipe vê apenas o que sua função exige, e fica registrado quando alguém abre os dados de um cliente para fazer uma ligação.",
          "**A página da sua viagem abre para qualquer pessoa que tenha o link.** Ela não tem senha e mostra sua viagem e o comprovante de pagamento, incluindo seu nome. Compartilhe o link apenas com pessoas de confiança. O botão \"Compartilhar com quem viaja com você\" cria outro link, que mostra o plano sem seu nome nem o pagamento.",
          "Se um vazamento de dados colocar você em risco, avisaremos os afetados e as autoridades, nos termos da lei.",
        ] },
        { id: "children", title: "Crianças", body: [
          "Só adultos podem comprar nossos serviços. Perguntamos a idade das crianças para calcular o preço da viagem, mas nunca os nomes.",
        ] },
        { id: "changes", title: "Cookies e alterações", body: [
          "Os cookies são explicados na nossa [Política de Cookies](/cookies).",
          "Atualizaremos esta página quando o que fazemos mudar e indicaremos a nova data no início. Se uma alteração for importante para uma compra que você já fez, enviaremos um e-mail.",
        ] },
      ],
    },
    terms: {
      title: "Termos de Uso",
      description: "Os termos para usar a Travelfolio e comprar um Plano de viagem ou a Reserva Assistida, incluindo os reembolsos e o direito de arrependimento.",
      intro: [
        "Estes termos valem quando você usa este site ou compra um Plano de viagem ou a Reserva Assistida. Eles não retiram nenhum direito que a lei garanta a você como consumidor.",
      ],
      sections: [
        { id: "who", title: "Quem somos", body: [
          `A Travelfolio é operada pela **${C.name}**, sociedade limitada portuguesa ("sociedade por quotas") com sede em ${C.addressPt}. Registrada na Conservatória do Registo Comercial de ${C.registryOffice}, com o número fiscal (NIF) e de pessoa jurídica ${C.taxNumber}. Capital social: € ${C.shareCapital.toLocaleString("pt-BR")}. E-mail: ${mail}. "Nós" se refere a esta empresa.`,
        ] },
        { id: "service", title: "O que vendemos", body: [
          "Vendemos planejamento de viagens, não viagens.",
          { list: [
            "**Consulta gratuita de orçamento**: uma estimativa na hora que indica se a viagem cabe no seu orçamento.",
            "**Plano de viagem**: um documento online com opções de voos, hospedagem, transporte e atividades, um roteiro dia a dia, custos e links para reservar.",
            "**Reserva Assistida**: um Plano de viagem e uma ligação telefônica em que um assistente orienta você enquanto faz as reservas. Pode não estar sempre à venda. Quando estiver, aparece no momento do pagamento.",
          ] },
          "Não vendemos, organizamos nem combinamos serviços de viagem, e nunca recebemos pagamentos de voos, hospedagem, aluguel de carros ou atividades. É você quem reserva e paga a cada fornecedor, em seu próprio nome. Esse contrato é entre você e o fornecedor, nas condições do fornecedor, que é o responsável pelo serviço.",
        ] },
        { id: "buying", title: "Comprar nossos serviços", body: [
          "Você precisa ter pelo menos 18 anos e informar dados corretos. Pode voltar e alterar o pedido até pagar. O contrato começa quando seu pagamento é confirmado. Você pode comprar em português ou em inglês.",
          "O preço é mostrado antes do pagamento, em euros, em rands, em dólares australianos ou em reais, e inclui o IVA aplicável. Se você pagar em reais, seu banco ou a operadora do seu cartão pode acrescentar o IOF, um imposto brasileiro, porque estamos fora do Brasil. O pagamento é processado pela Stripe. O comprovante de pagamento fica na página da sua viagem, e você pode [pedir sua fatura](/invoice).",
          "Normalmente, o Plano de viagem fica pronto poucos minutos depois do pagamento, na página da sua viagem. Nós o abrimos depois de enviar o e-mail que confirma sua compra. Se não for possível enviar esse e-mail, você pode corrigir seu endereço na página da sua viagem, e continuamos tentando. Se não conseguirmos concluir o Plano de viagem automaticamente, entraremos em contato para mudar a viagem ou fazer o reembolso. As ligações da Reserva Assistida começam quando o Plano de viagem estiver pronto.",
        ] },
        { id: "prices", title: "Preços e informações no seu Plano de viagem", body: [
          "Cada Plano de viagem indica quais preços vieram de uma fonte em tempo real e quais são estimativas. Ambos podem mudar antes de você reservar, e a disponibilidade não é garantida. Sempre confirme o preço, as datas e as condições no site do fornecedor antes de pagar.",
          "Partes do Plano de viagem, como o roteiro dia a dia e as notas de entrada, podem ser escritas por IA e conter erros. Verifique os fatos que forem importantes para você.",
          "**As regras sobre passaportes, vistos, trânsito e saúde são apenas uma orientação.** Cabe a você confirmá-las com fontes oficiais e ter os documentos e o seguro adequados.",
        ] },
        { id: "refunds", title: "Quando fazemos o reembolso", body: [
          "Reembolsamos o valor total da taxa de planejamento se:",
          { list: [
            "não conseguirmos criar um roteiro realista dentro do orçamento e da classe que você indicou, ou",
            "a opção mais próxima que podemos oferecer exigir uma concessão e você não a aceitar.",
          ] },
          "**Você decide sobre a concessão antes de ver o Plano de viagem completo.** Se a opção mais próxima passar do seu orçamento ou tiver uma classe de voo ou um nível de hospedagem inferior ao que você pediu, a página da sua viagem mostra o que muda, os preços e os horários aproximados dos voos, sem nomes de companhias aéreas, nomes dos lugares de hospedagem nem links de reserva. Se você recusar ali, reembolsamos o valor total. Se aceitar, abrimos o Plano de viagem completo e não fazemos mais o reembolso por causa dessa concessão.",
          "Esses dois reembolsos dependem dos preços no dia em que entregamos seu Plano de viagem. Os preços podem mudar depois, e um aumento posterior não é, por si só, motivo para esses reembolsos, mesmo que uma verificação de preços o mostre.",
          `Você também pode escrever para ${mail} e informar sua referência da reserva. Fazemos o reembolso pelo mesmo meio de pagamento que você usou, em até 14 dias após o acordo sobre o reembolso. Se houver algum problema com seu Plano de viagem, fale conosco: a lei também dá a você o direito à correção de um serviço digital com defeito, à redução do preço ou ao reembolso.`,
          "Não podemos reembolsar o que você pagou a companhias aéreas, hotéis ou outros fornecedores. Entre em contato diretamente com eles.",
        ] },
        { id: "cancel", title: "Direito de arrependimento de 14 dias", body: [
          "Como consumidor, você pode cancelar sua compra em até 14 dias, sem informar o motivo. Damos esse direito aos clientes de todos os países.",
          "Como o Plano de viagem é entregue online quase imediatamente, pedimos no pagamento que você aceite que comecemos logo. Se você aceitar:",
          { list: [
            "**Plano de viagem**: você perde o direito de arrependimento quando seu Plano de viagem for entregue.",
            "**Reserva Assistida**: você perde esse direito quando a reserva orientada for concluída. Se cancelar depois da entrega do Plano de viagem mas antes desse momento, ficamos com o preço do Plano de viagem vendido separadamente e reembolsamos o restante.",
          ] },
          "Você mantém os 14 dias completos se não obtivermos essa aceitação ou não a confirmarmos nos termos da lei. Os reembolsos da seção anterior valem em qualquer caso.",
          `Para cancelar, use a página [Cancelar uma compra](/cancel), que também aparece na página da sua viagem enquanto você puder cancelar. Enviaremos uma confirmação por e-mail. Se preferir, envie uma mensagem clara para ${mail} antes do fim dos 14 dias. Você pode usar este texto, mas não é obrigatório:`,
          `"À ${C.name}, ${C.addressPt}, ${C.email}: comunico que desisto do meu contrato referente ao seguinte serviço: [Plano de viagem ou Reserva Assistida]. Comprado em: [data]. Referência da reserva: [TRV-...]. Nome: [seu nome]. Endereço: [seu endereço]. Data: [hoje]."`,
          "Faremos o reembolso em até 14 dias após sua mensagem, pelo mesmo meio de pagamento que você usou e sem custos para você.",
        ] },
        { id: "recheck", title: "Uma verificação de preços gratuita", body: [
          "Em até 48 horas após a entrega, você pode pedir uma vez, na página da sua viagem, uma verificação de preços gratuita. Consultamos nossos fornecedores sobre o preço atual dos mesmos voos e hotéis e o mostramos ao lado do preço do seu Plano de viagem. Ela cobre apenas os preços que vieram de um fornecedor, não nossas estimativas, por isso não está disponível em todos os Planos de viagem. Não altera sua viagem, não cria um novo Plano de viagem e não garante o preço.",
          "A verificação é um extra. Não substitui nem limita seu direito de arrependimento, os reembolsos acima nem seus direitos legais.",
        ] },
        { id: "change", title: "Uma mudança grátis", body: [
          "Em até 48 horas após a entrega, você pode mudar seu Plano de viagem uma vez, sem custo, na página da sua viagem: o nível da hospedagem ou a data de início, em até 3 dias. As cidades, a duração, os viajantes e o orçamento continuam os mesmos.",
          "Criamos um novo plano com os preços daquele momento, que substitui o primeiro. Se não for possível criá-lo dentro do seu orçamento, ou se ele ficasse mais longe do que você pediu do que o plano atual, nada muda e você mantém a mudança grátis. Durante as mesmas 48 horas, você pode voltar uma vez ao primeiro plano, com os preços que ele tinha. Depois de uma mudança, você pode usar a verificação de preços para o novo plano.",
          "Se você já reservou alguma parte da viagem, confira se ela ainda serve antes de mudar o plano. Não podemos alterar reservas que você fez com fornecedores.",
          "A mudança grátis é um extra. Ela não inicia uma nova entrega e não substitui nem limita seu direito de arrependimento, os reembolsos acima nem seus direitos legais.",
        ] },
        { id: "assisted", title: "Ligações da Reserva Assistida", body: [
          "Nossos assistentes trabalham em uma central de atendimento na África do Sul. Eles orientam, mas é você quem faz todas as reservas e pagamentos. Nunca pedem números de cartão, códigos de segurança, senhas ou PIN. Se alguém fizer isso, desligue e avise-nos.",
          "Se não conseguirmos falar com você, tentaremos novamente. Se não pudermos fazer a ligação, reembolsamos a diferença entre a Reserva Assistida e o Plano de viagem.",
        ] },
        { id: "links", title: "Links de reserva e comissões", body: [
          "Alguns links de reserva podem nos render uma comissão paga pelo fornecedor. Isso não acrescenta nada ao que você paga. Não controlamos os sites de outras empresas.",
        ] },
        { id: "use", title: "Uso do site e do seu Plano de viagem", body: [
          "Seu Plano de viagem é para você e para as pessoas que viajam com você. Você pode imprimi-lo e compartilhá-lo com elas, mas não revendê-lo nem publicá-lo. O site, seu design e seus textos pertencem a nós ou a quem nos concedeu licença.",
          "A lista de cidades usa dados do [GeoNames](https://www.geonames.org), com a licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), que adaptamos.",
          "Não use o site de forma abusiva, por exemplo tentando burlar a segurança, copiando-o com ferramentas automáticas ou fazendo pedidos falsos. Nesses casos, podemos bloquear o acesso ou recusar um pedido.",
        ] },
        { id: "liability", title: "Nossa responsabilidade", body: [
          "Somos responsáveis por prestar nosso serviço de planejamento com o devido cuidado. Se não cumprirmos estes termos, respondemos pelos prejuízos que sejam uma consequência previsível.",
          "Não somos responsáveis pelo que os fornecedores fazem, como cancelar voos ou alterar preços, nem por prejuízos causados por dados incorretos que você tenha informado ou por acontecimentos fora do nosso controle.",
          "Nada nestes termos limita nossa responsabilidade por morte ou danos pessoais, dolo ou culpa grave, ou por qualquer outra situação em que a lei não permita essa limitação, nem seus direitos legais quando um serviço digital tem defeito.",
        ] },
        { id: "complaints", title: "Reclamações e disputas", body: [
          `Escreva primeiro para ${mail}, para que possamos tentar resolver o problema.`,
          ...(C.complaintsBook ? ["Você também pode reclamar no [Livro de Reclamações eletrônico](https://www.livroreclamacoes.pt) de Portugal."] : []),
          "Os consumidores podem recorrer a uma entidade de resolução alternativa de disputas. Para nosso endereço em Cascais, é o [Centro de Arbitragem de Conflitos de Consumo de Lisboa](https://www.centroarbitragemlisboa.pt), Rua dos Douradores, 116, 2.º, 1100-207 Lisboa. Há outras em [consumidor.gov.pt](https://www.consumidor.gov.pt).",
        ] },
        { id: "law", title: "Lei e tribunais", body: [
          "Vale a lei portuguesa. Se você for consumidor, mantém também a proteção das leis obrigatórias do país onde mora, como as leis de defesa do consumidor da África do Sul, da Austrália ou do Brasil, e pode recorrer aos tribunais desse país.",
          "**Na Austrália**, a lei do consumidor (Australian Consumer Law) dá aos consumidores garantias que nada nestes termos exclui ou limita. Entre outras coisas, precisamos prestar o serviço com o devido cuidado e competência, e você pode ter direito a um reembolso se houver um problema grave.",
          "**No Brasil**, o Código de Defesa do Consumidor permite que o consumidor desista de uma compra feita pela internet no prazo de 7 dias. Nada nestes termos exclui ou limita os direitos que ele garante a você.",
        ] },
        { id: "changes", title: "Privacidade e alterações", body: [
          "Nossa [Política de Privacidade](/privacy) e nossa [Política de Cookies](/cookies) explicam como tratamos seus dados.",
          "Podemos atualizar estes termos. A versão em vigor quando você comprou continua valendo para essa compra. Se alguma parte destes termos não for válida, o restante continua valendo.",
        ] },
      ],
    },
    cookies: {
      title: "Política de Cookies",
      description: "Quais cookies a Travelfolio usa. Não temos cookies de publicidade nem de rastreamento.",
      intro: [
        "Cookies são pequenos arquivos que um site guarda no seu dispositivo. **A Travelfolio não usa cookies de publicidade, de análise nem de rastreamento**, por isso não mostramos um aviso de cookies. Os poucos cookies indicados abaixo são necessários para algo que você pediu ou para manter o site seguro.",
      ],
      sections: [
        { id: "ours", title: "Nossos cookies", body: [
          { head: ["Nome", "O que faz", "Quanto tempo dura"], rows: [
            ["lang", "Lembra o idioma que você escolheu. Só é criado quando você usa o seletor de idioma", "1 ano"],
            ["tf_admin", "Mantém a sessão da nossa equipe na área de administração. Os clientes nunca o recebem", "Até o fim da sessão"],
          ] },
        ] },
        { id: "others", title: "Cookies de outras empresas", body: [
          { head: ["Quem", "O que faz", "Quanto tempo dura"], rows: [
            ["Cloudflare, que protege nossa hospedagem", "Pode criar cookies de segurança, como __cf_bm, para distinguir pessoas de robôs maliciosos", "Cerca de 30 minutos, no caso de __cf_bm"],
            ["Stripe, na própria página de pagamento", "Processa o pagamento e previne fraudes. Cria esses cookies no site da Stripe, não no nosso", "Consulte a [política de cookies da Stripe](https://stripe.com/legal/cookies-policy)"],
          ] },
          "Quando você segue um link para uma companhia aérea, um hotel ou um site de reservas, esse site tem seus próprios cookies e pede seu próprio consentimento. Ele pode registrar que você veio da Travelfolio, para que possamos receber uma comissão.",
        ] },
        { id: "counting", title: "Como contamos as visitas", body: [
          "Contamos as visitas, as verificações de orçamento e o anúncio ou site de origem como totais diários. Fazemos isso sem cookies, sem guardar nada no seu dispositivo e sem conservar seu endereço de internet. Verificamos em nosso próprio servidor a que país ele pertence e guardamos apenas o total de cada mercado.",
        ] },
        { id: "control", title: "Suas escolhas", body: [
          "Você pode apagar ou bloquear os cookies nas configurações do seu navegador. A Travelfolio continua funcionando, mas não lembra seu idioma, e pode aparecer uma verificação de segurança com mais frequência.",
          "Se um dia quisermos usar cookies que não sejam estritamente necessários, pediremos primeiro seu consentimento.",
        ] },
        { id: "contact", title: "Perguntas", body: [
          `Escreva para ${mail}. Nossa [Política de Privacidade](/privacy) explica como tratamos os dados pessoais.`,
        ] },
      ],
    },
  },
};
