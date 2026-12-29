/** Portuguese (Portugal) legal texts. Same sections and order as en.ts. */
import { COMPANY as C } from "@/lib/company";
import type { LegalTexts } from "./types";

const mail = `[${C.email}](mailto:${C.email})`;

export const pt: LegalTexts = {
  updatedLabel: "Última atualização",
  contents: "Nesta página",
  draft: "**Versão provisória.** Este texto ainda tem de ser revisto por advogados em Portugal, na África do Sul, na Austrália e no Brasil antes do lançamento.",
  pages: {
    privacy: {
      title: "Política de Privacidade",
      description: "Que dados pessoais a Travelfolio recolhe, para quê, quem os recebe, durante quanto tempo os guardamos e quais são os seus direitos.",
      intro: [
        "Esta política explica o que a Travelfolio faz com os seus dados pessoais quando utiliza este site ou nos faz uma compra.",
        { list: [
          "Utilizamos os seus dados para planear a sua viagem, cobrar a nossa taxa de planeamento, emitir a sua fatura e responder-lhe.",
          "Não vendemos os seus dados e não utilizamos cookies de publicidade nem de rastreio.",
          "Nunca vemos o número completo do seu cartão e nunca pedimos o número do seu passaporte.",
          "Pode pedir uma cópia dos seus dados, ou pedir que os apaguemos, em qualquer altura.",
        ] },
      ],
      sections: [
        { id: "who", title: "Quem é o responsável", body: [
          `A Travelfolio é explorada pela **${C.name}**, ${C.addressPt}, NIF ${C.taxNumber}. Somos nós que decidimos como os seus dados são utilizados, o que faz de nós o "responsável pelo tratamento" nos termos do Regulamento Geral sobre a Proteção de Dados (RGPD) da UE e a "responsible party" nos termos da lei sul-africana de proteção de dados pessoais (POPIA).`,
          `Para qualquer questão sobre os seus dados, escreva para ${mail}.`,
        ] },
        { id: "what", title: "O que recolhemos e para quê", body: [
          "A maior parte destes dados é fornecida por si. A morada de faturação e o país do cartão são-nos enviados pela Stripe, a nossa empresa de pagamentos, depois de pagar.",
          { head: ["Dados", "Para que os utilizamos", "Fundamento jurídico (RGPD)"], rows: [
            ["**A sua viagem**: cidades, datas, orçamento, classe, tipo e nível de alojamento, número de adultos, idades das crianças, tipo de férias, motivo da viagem, opções de aluguer de carro e idade do condutor principal", "Verificar o seu orçamento e criar o seu Plano de viagem", "Diligências pré-contratuais a seu pedido e contrato"],
            ["**A sua identificação**: nome, email, nacionalidade do passaporte (e uma segunda, se a indicar), país onde vive, idioma, preferências de viagem e notas que escrever", "Criar o seu Plano de viagem, preparar notas de entrada para a sua nacionalidade e contactá-lo(a) sobre a sua encomenda", "Contrato"],
            ["**Lembrete**: o seu email, se nos pedir que lhe lembremos uma viagem que ainda não comprou", "Enviar-lhe um único email 24 horas depois de criar a viagem. Uma ligação no email termina todos os lembretes", "O seu consentimento, que pode retirar a qualquer momento"],
            ["**Apenas na Reserva Assistida**: número de telefone, melhor hora para ligar e notas das nossas chamadas", "Ligar-lhe e orientar as suas reservas", "Contrato"],
            ["**Dados da fatura**: nome, morada e número fiscal para faturação, se os indicar", "Emitir a sua fatura. Um número de IVA da UE é também verificado no serviço VIES da UE", "Obrigação legal"],
            ["**Pagamento**: valor, data, referência do pagamento, reembolsos, o que aceitou no pagamento, a sua resposta se lhe propusermos uma cedência e a sua declaração, se cancelar", "Confirmar a sua compra, provar o que foi acordado, manter a nossa contabilidade e fazer reembolsos", "Contrato e obrigação legal"],
            ["**Prova do seu país**: o país que nos indica, a morada de faturação, o país do seu cartão e o seu endereço de internet (IP), com o país a que pertence", "Cobrar o IVA correto e comprová-lo perante as autoridades fiscais", "Obrigação legal"],
            ["**Dados técnicos**: o seu endereço de internet e dados básicos de cada pedido", "Apresentar o site, mantê-lo seguro, impedir abusos e escolher o idioma na primeira visita", "O nosso interesse legítimo em ter um site seguro e a funcionar"],
            ["**Contagem de visitas**: totais diários de visitas por país, verificações de orçamento, destinos e o anúncio ou site de origem", "Perceber o que funciona. São apenas totais e não identificam ninguém", "Depois de contados, não são dados pessoais"],
          ] },
          "Os dados assinalados como obrigatórios nos nossos formulários são necessários para criar o seu Plano de viagem, receber o pagamento ou cumprir regras fiscais. Sem eles, não lhe podemos vender um Plano de viagem. Os restantes são facultativos.",
          "**Não escreva nas notas dados de saúde, números de passaporte nem dados de cartões.** Se nos disser que precisa de acesso sem degraus, utilizamos essa informação apenas para planear a sua viagem.",
          "Se viajar com outras pessoas, perguntamos apenas quantos são os adultos e as idades das crianças, não os nomes. Não acrescente às notas dados de outras pessoas sem o acordo delas.",
        ] },
        { id: "ai", title: "Planeamento automático e IA", body: [
          "O nosso software cria e verifica o seu Plano de viagem automaticamente. Quando é utilizada IA para o roteiro dia a dia e as notas de entrada, enviamos ao fornecedor de IA a sua viagem, as idades dos viajantes, a nacionalidade, as preferências de viagem e as notas que escreveu. Não enviamos o seu nome, email, número de telefone nem dados de pagamento.",
          "Isto não dá origem a decisões com efeitos jurídicos, ou efeitos graves semelhantes, sobre si. É sempre o cliente quem escolhe o que reservar, e pode pedir a uma pessoa que analise qualquer resultado.",
        ] },
        { id: "sharing", title: "Quem recebe os seus dados", body: [
          "Partilhamos com cada entidade apenas o que é necessário para a sua tarefa. As entidades envolvidas dependem da sua viagem e da sua encomenda.",
          { head: ["Quem", "Para quê", "O que recebe"], rows: [
            ["**Render** (EUA), com servidores em Frankfurt, na Alemanha, e **Cloudflare**, utilizada pela Render", "Alojar o site e guardar os seus dados", "Tudo o que está guardado no site e dados técnicos, como o seu endereço de internet"],
            ["**Stripe**", "Receber pagamentos e fazer reembolsos", "O seu email, o valor, um número de encomenda e os dados do cartão e de faturação que escrever na página da Stripe. Se pagar com Pix, também o seu CPF, e o pagamento é tratado pela Ebanx, parceira da Stripe. Consulte a [política de privacidade da Stripe](https://stripe.com/privacy)"],
            ["**Anthropic**", "IA para o roteiro dia a dia e as notas de entrada", "Os dados da viagem indicados acima, sem o seu nome nem os seus contactos"],
            ["**Duffel** (Reino Unido)", "Preços de voos", "Percurso, datas, classe, número de adultos e idades das crianças. Sem nomes nem contactos"],
            ["**Google Maps**", "Tempos de percurso", "Apenas nomes de cidades"],
            ["**O nosso centro de atendimento na África do Sul**", "Chamadas da Reserva Assistida, se a comprar", "Nome, número de telefone, país e Plano de viagem. Não recebe o seu email, a nacionalidade, as notas nem os pagamentos"],
            ["**Software de faturação**", "Emitir faturas", "Nome, email, dados da fatura e o que comprou"],
            ["**Xneelo** (África do Sul)", "O nosso email", "As mensagens entre si e nós, com o seu nome, o seu email e o que nelas consta sobre a sua encomenda"],
            ["**Autoridades fiscais e o serviço VIES da UE**", "Obrigações fiscais", "Registos de faturas e de IVA, ou o número de IVA a verificar"],
          ] },
          "Também podemos comunicar dados a tribunais, autoridades ou consultores quando a lei o exigir ou para nos defendermos num processo. Se o negócio passar para outra empresa, os seus dados podem acompanhá-lo com a mesma proteção, e avisaremos antes.",
          "Quando segue uma ligação para uma companhia aérea, um hotel ou um site de reservas, aplica-se a política de privacidade dessa empresa. As nossas ligações podem incluir as cidades, as datas e o número de viajantes, para que a pesquisa já apareça preenchida, mas não o seu nome nem os seus contactos.",
        ] },
        { id: "transfers", title: "Dados fora da UE", body: [
          "Os dados do site estão guardados na Alemanha. Algumas das empresas acima estão fora do Espaço Económico Europeu ou podem tratar dados fora dele:",
          { list: [
            "**Estados Unidos** (Render, Cloudflare e, em alguns casos, Stripe e Anthropic): os dados estão protegidos pelo Quadro de Privacidade de Dados UE-EUA, quando a empresa está certificada, ou pelas cláusulas contratuais-tipo da UE.",
            "**Reino Unido** (Duffel): a Comissão Europeia decidiu que o Reino Unido protege adequadamente os dados pessoais.",
            "**África do Sul** (Xneelo e centro de atendimento): não existe uma decisão desse tipo para a África do Sul. As condições de tratamento de dados da Xneelo obrigam-na a cumprir o RGPD e a POPIA. Não daremos ao centro de atendimento acesso aos dados dos clientes enquanto não estiverem assinadas com ele as cláusulas contratuais-tipo da UE.",
          ] },
          `Escreva para ${mail} se quiser saber mais sobre estas garantias ou obter uma cópia.`,
        ] },
        { id: "retention", title: "Durante quanto tempo os guardamos", body: [
          { head: ["Dados", "Durante quanto tempo"], rows: [
            ["Viagens que não pagou, com os dados que introduziu e o lembrete, se o pediu", "Apagadas 72 horas depois de criar a viagem. Se um pagamento ainda estiver aberto ou a caminho, esperamos até terminar"],
            ["Planos de viagem que pagou, com os dados que introduziu", "Até nos pedir que os apaguemos, para que a sua ligação continue a funcionar"],
            ["O seu pedido para não receber mais lembretes", "Até nos pedir que o retiremos. Guardamos o seu email em código, e não o próprio endereço"],
            ["Número de telefone e notas das chamadas", "Apagados 180 dias depois de concluída a sua reserva assistida"],
            ["Prova do seu país, se começou a pagar mas não concluiu", "Apagada com a viagem e, no máximo, ao fim de 7 dias"],
            ["Prova do seu país, se pagou", "Dez anos civis completos após a venda, e depois é apagada"],
            ["Registos de pagamentos e faturas", "Pelo menos dez anos, por exigência da lei fiscal"],
            ["Cópias de segurança", "Cerca de 7 dias, pelo que os dados apagados podem manter-se nelas durante esse tempo"],
          ] },
        ] },
        { id: "rights", title: "Os seus direitos", body: [
          "Pode pedir-nos que:",
          { list: [
            "lhe enviemos uma cópia dos seus dados, ou os enviemos a si ou a outra empresa num formato comum",
            "os corrijamos",
            "os apaguemos. Temos, ainda assim, de guardar os registos de pagamentos, incluindo o seu nome e a prova do país, durante o tempo exigido pela lei fiscal",
            "limitemos a sua utilização, ou deixemos de os utilizar quando nos baseamos no nosso interesse legítimo",
          ] },
          `Escreva para ${mail} a partir do email com que fez a encomenda, para confirmarmos a sua identidade. É gratuito e respondemos no prazo de um mês. Se o pedido for complexo, a lei permite-nos mais dois meses, no máximo, e avisaremos se precisarmos deles.`,
          "Também pode apresentar queixa à autoridade de proteção de dados do país onde vive ou trabalha. Em Portugal, é a [CNPD](https://www.cnpd.pt), Av. D. Carlos I, 134, 1.º, 1200-651 Lisboa, geral@cnpd.pt.",
        ] },
        { id: "south-africa", title: "Se estiver na África do Sul", body: [
          `Quando a POPIA se aplica, tem os direitos que essa lei lhe confere, incluindo o de consultar, corrigir ou apagar os seus dados e o de se opor à sua utilização. Envie os pedidos ao nosso responsável pela informação (Information Officer) através de ${mail}.`,
          "Os seus dados estão guardados na Alemanha e são tratados nos países indicados acima, ao abrigo de leis ou contratos que os protegem.",
          "Pode apresentar queixa ao [Information Regulator](https://inforegulator.org.za), Woodmead North Office Park, 54 Maxwell Drive, Woodmead, Johannesburg, 2191, POPIAComplaints@inforegulator.org.za.",
        ] },
        { id: "australia", title: "Se estiver na Austrália", body: [
          `Quando se aplica a lei de privacidade australiana (Privacy Act 1988), tem os direitos que ela lhe dá, incluindo o de consultar e corrigir as suas informações. Escreva para ${mail} para os exercer ou para apresentar queixa.`,
          "As suas informações são guardadas na Alemanha e tratadas nos países indicados acima, ao abrigo de leis ou contratos que as protegem.",
          "Se não ficar satisfeito com a nossa resposta, pode apresentar queixa ao [Office of the Australian Information Commissioner](https://www.oaic.gov.au).",
        ] },
        { id: "brazil", title: "Se estiver no Brasil", body: [
          `Quando se aplica a Lei Geral de Proteção de Dados (LGPD) brasileira, somos o "controlador" e tem os direitos que ela lhe dá. Incluem saber se tratamos os seus dados, consultá-los, corrigi-los, transferi-los ou apagá-los, e saber com quem os partilhamos. Escreva para ${mail} para os exercer.`,
          "As suas informações são guardadas na Alemanha e tratadas nos países indicados acima, ao abrigo de leis ou contratos que as protegem. O Brasil e a União Europeia reconhecem, cada um, que o outro protege adequadamente os dados pessoais.",
          "Pode apresentar queixa à [Autoridade Nacional de Proteção de Dados (ANPD)](https://www.gov.br/anpd) do Brasil.",
        ] },
        { id: "security", title: "Como protegemos os seus dados", body: [
          "O site utiliza ligações encriptadas, cada pessoa da equipa vê apenas o que a sua função exige, e fica registado quando alguém abre os dados de um cliente para fazer uma chamada.",
          "**A página da sua viagem abre a qualquer pessoa que tenha a ligação.** Não tem palavra-passe e mostra a sua viagem e o comprovativo de pagamento, incluindo o seu nome. Partilhe a ligação apenas com pessoas de confiança. O botão «Partilhar com quem viaja consigo» cria outra ligação, que mostra o plano sem o seu nome nem o pagamento.",
          "Se uma violação de dados o(a) puser em risco, avisaremos os afetados e as autoridades, nos termos da lei.",
        ] },
        { id: "children", title: "Crianças", body: [
          "Só os adultos podem comprar os nossos serviços. Perguntamos as idades das crianças para calcular o preço da viagem, mas nunca os nomes.",
        ] },
        { id: "changes", title: "Cookies e alterações", body: [
          "Os cookies são explicados na nossa [Política de Cookies](/cookies).",
          "Atualizaremos esta página quando o que fazemos mudar e indicaremos a nova data no início. Se uma alteração for importante para uma encomenda que já fez, enviaremos um email.",
        ] },
      ],
    },
    terms: {
      title: "Termos de Utilização",
      description: "Os termos para utilizar a Travelfolio e comprar um Plano de viagem ou a Reserva Assistida, incluindo os reembolsos e o direito de livre resolução.",
      intro: [
        "Estes termos aplicam-se quando utiliza este site ou compra um Plano de viagem ou a Reserva Assistida. Não retiram nenhum direito que a lei lhe confira como consumidor.",
      ],
      sections: [
        { id: "who", title: "Quem somos", body: [
          `A Travelfolio é explorada pela **${C.name}**, sociedade por quotas com sede na ${C.addressPt}. Matriculada na Conservatória do Registo Comercial de ${C.registryOffice}, com o NIF e número de pessoa coletiva ${C.taxNumber}. Capital social: ${C.shareCapital.toLocaleString("en-GB").replace(",", "\u00a0")} €. Email: ${mail}. "Nós" refere-se a esta empresa.`,
        ] },
        { id: "service", title: "O que vendemos", body: [
          "Vendemos planeamento de viagens, não viagens.",
          { list: [
            "**Verificação gratuita do orçamento**: uma estimativa imediata que indica se a viagem cabe no seu orçamento.",
            "**Plano de viagem**: um documento online com opções de voos, alojamento, transportes e atividades, um roteiro dia a dia, custos e ligações para reservar.",
            "**Reserva Assistida**: um Plano de viagem e uma chamada telefónica em que um assistente o(a) orienta enquanto faz as reservas. Pode não estar sempre à venda. Se a puder comprar, aparece no momento do pagamento.",
          ] },
          "Não vendemos, organizamos nem combinamos serviços de viagem, e nunca recebemos pagamentos de voos, alojamento, aluguer de carros ou atividades. É o cliente quem reserva e paga a cada fornecedor, em seu próprio nome. Esse contrato é celebrado entre o cliente e o fornecedor, nas condições do fornecedor, que é o responsável pelo serviço.",
        ] },
        { id: "buying", title: "Comprar os nossos serviços", body: [
          "Tem de ter pelo menos 18 anos e indicar dados corretos. Pode voltar atrás e alterar a encomenda até pagar. O contrato começa quando o seu pagamento é confirmado. Pode comprar em português ou em inglês.",
          "O preço é apresentado antes de pagar, em euros, em rands, em dólares australianos ou em reais, e inclui o IVA aplicável. Se pagar em reais, o seu banco ou a empresa do seu cartão pode acrescentar o IOF, um imposto brasileiro, porque estamos fora do Brasil. O pagamento é processado pela Stripe. O comprovativo de pagamento fica na página da sua viagem, e pode [pedir a sua fatura](/invoice).",
          "Normalmente, o Plano de viagem fica pronto poucos minutos depois do pagamento, na página da sua viagem. Abrimo-lo depois de enviarmos o email que confirma a sua compra. Se não for possível enviar esse email, pode corrigir o seu endereço na página da sua viagem, e continuamos a tentar. Se não o conseguirmos concluir automaticamente, entraremos em contacto para alterar a viagem ou fazer o reembolso. As chamadas da Reserva Assistida começam quando o Plano de viagem estiver pronto.",
        ] },
        { id: "prices", title: "Preços e informações no seu Plano de viagem", body: [
          "Cada Plano de viagem indica que preços vieram de uma fonte em tempo real e quais são estimativas. Ambos podem mudar antes de reservar, e a disponibilidade não é garantida. Confirme sempre o preço, as datas e as condições no site do fornecedor antes de pagar.",
          "Partes do Plano de viagem, como o roteiro dia a dia e as notas de entrada, podem ser escritas por IA e conter erros. Verifique os factos que forem importantes para si.",
          "**As regras sobre passaportes, vistos, trânsito e saúde são apenas uma orientação.** Cabe-lhe confirmá-las junto de fontes oficiais e ter os documentos e o seguro adequados.",
        ] },
        { id: "refunds", title: "Quando fazemos o reembolso", body: [
          "Reembolsamos a totalidade da taxa de planeamento se:",
          { list: [
            "não conseguirmos criar um itinerário realista dentro do orçamento e da classe que indicou, ou",
            "a opção mais próxima que podemos oferecer exigir uma cedência e não a aceitar.",
          ] },
          "**Decide sobre a cedência antes de ver o Plano de viagem completo.** Se a opção mais próxima ultrapassar o seu orçamento ou tiver uma classe de voo ou um nível de alojamento inferior ao que pediu, a página da sua viagem mostra-lhe o que muda, os preços e os horários aproximados dos voos, sem nomes de companhias aéreas, nomes de alojamentos nem ligações de reserva. Se a recusar aí, reembolsamos a totalidade. Se a aceitar, abrimos o Plano de viagem completo e deixamos de fazer o reembolso por causa dessa cedência.",
          "Estes dois reembolsos dependem dos preços no dia em que entregamos o seu Plano de viagem. Os preços podem mudar depois, e uma subida posterior não é, por si só, motivo para estes reembolsos, mesmo que uma verificação de preços a mostre.",
          `Também pode escrever para ${mail} e indicar a sua referência de reserva. Fazemos o reembolso pelo meio de pagamento que utilizou, no prazo de 14 dias após o acordo sobre o reembolso. Se houver algum problema com o seu Plano de viagem, diga-nos: a lei também lhe dá o direito à correção de um serviço digital defeituoso, à redução do preço ou ao reembolso.`,
          "Não podemos reembolsar o que pagou a companhias aéreas, hotéis ou outros fornecedores. Contacte-os diretamente.",
        ] },
        { id: "cancel", title: "Direito de livre resolução no prazo de 14 dias", body: [
          "Como consumidor, pode cancelar a sua compra no prazo de 14 dias, sem indicar o motivo. Damos este direito aos clientes de todos os países.",
          "Como o Plano de viagem é entregue online quase de imediato, pedimos-lhe no pagamento que aceite que comecemos logo. Se aceitar:",
          { list: [
            "**Plano de viagem**: perde o direito de livre resolução quando o seu Plano de viagem for entregue.",
            "**Reserva Assistida**: perde esse direito quando a reserva orientada estiver concluída. Se cancelar depois da entrega do Plano de viagem mas antes desse momento, ficamos com o preço do Plano de viagem em separado e reembolsamos o restante.",
          ] },
          "Mantém os 14 dias completos se não obtivermos essa aceitação ou não lha confirmarmos nos termos da lei. Os reembolsos da secção anterior aplicam-se em qualquer caso.",
          `Para cancelar, utilize a página [Cancelar uma compra](/cancel), que também aparece na página da sua viagem enquanto puder cancelar. Enviaremos uma confirmação por email. Em alternativa, envie uma mensagem clara para ${mail} antes do fim dos 14 dias. Pode utilizar este texto, mas não é obrigatório:`,
          `"À ${C.name}, ${C.addressPt}, ${C.email}: comunico que resolvo o meu contrato relativo ao seguinte serviço: [Plano de viagem ou Reserva Assistida]. Encomendado em: [data]. Referência de reserva: [TRV-...]. Nome: [o seu nome]. Morada: [a sua morada]. Data: [hoje]."`,
          "Faremos o reembolso no prazo de 14 dias após a sua mensagem, pelo meio de pagamento que utilizou e sem custos para si.",
        ] },
        { id: "recheck", title: "Uma verificação de preços gratuita", body: [
          "No prazo de 48 horas após a entrega, pode pedir uma vez, na página da sua viagem, uma verificação de preços gratuita. Pedimos aos nossos fornecedores o preço atual dos mesmos voos e hotéis e mostramo-lo ao lado do preço do seu Plano de viagem. Abrange apenas os preços que vieram de um fornecedor, não as nossas estimativas, por isso não está disponível em todos os Planos de viagem. Não altera a sua viagem, não cria um novo Plano de viagem e não lhe garante o preço.",
          "A verificação é um extra. Não substitui nem limita o seu direito de livre resolução, os reembolsos acima nem os seus direitos legais.",
        ] },
        { id: "change", title: "Uma alteração gratuita", body: [
          "No prazo de 48 horas após a entrega, pode alterar o seu Plano de viagem uma vez, sem custos, na página da sua viagem: o nível do alojamento ou a data de início, até 3 dias. As cidades, a duração, os viajantes e o orçamento mantêm-se.",
          "Criamos um novo plano com os preços desse momento, que substitui o primeiro. Se não for possível criá-lo dentro do seu orçamento, ou se ficasse mais longe do que pediu do que o plano atual, nada muda e mantém a alteração gratuita. Durante as mesmas 48 horas, pode voltar uma vez ao primeiro plano, com os preços que tinha então. Depois de uma alteração, pode usar a verificação de preços para o novo plano.",
          "Se já reservou alguma parte da viagem, confirme que continua a servir antes de alterar o plano. Não podemos alterar reservas que fez junto de fornecedores.",
          "A alteração gratuita é um extra. Não dá início a uma nova entrega e não substitui nem limita o seu direito de livre resolução, os reembolsos acima nem os seus direitos legais.",
        ] },
        { id: "assisted", title: "Chamadas da Reserva Assistida", body: [
          "Os nossos assistentes trabalham num centro de atendimento na África do Sul. Dão-lhe orientação, mas é o cliente quem faz todas as reservas e pagamentos. Nunca pedem números de cartão, códigos de segurança, palavras-passe ou PIN. Se alguém o fizer, desligue e avise-nos.",
          "Se não o(a) conseguirmos contactar, voltaremos a tentar. Se não pudermos fazer a chamada, reembolsamos a diferença entre a Reserva Assistida e o Plano de viagem.",
        ] },
        { id: "links", title: "Ligações de reserva e comissões", body: [
          "Algumas ligações de reserva podem dar-nos uma comissão paga pelo fornecedor. Isso não acrescenta nada ao que paga. Não controlamos os sites de outras empresas.",
        ] },
        { id: "use", title: "Utilização do site e do seu Plano de viagem", body: [
          "O seu Plano de viagem destina-se a si e às pessoas que viajam consigo. Pode imprimi-lo e partilhá-lo com elas, mas não revendê-lo nem publicá-lo. O site, o seu design e os seus textos pertencem-nos ou a quem nos concedeu licença.",
          "A lista de cidades usa dados do [GeoNames](https://www.geonames.org), com a licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), que adaptámos.",
          "Não utilize o site de forma abusiva, por exemplo tentando contornar a segurança, copiando-o com ferramentas automáticas ou fazendo encomendas falsas. Nesses casos, podemos bloquear o acesso ou recusar uma encomenda.",
        ] },
        { id: "liability", title: "A nossa responsabilidade", body: [
          "Somos responsáveis por prestar o nosso serviço de planeamento com o devido cuidado. Se não cumprirmos estes termos, respondemos pelos prejuízos que sejam uma consequência previsível.",
          "Não somos responsáveis pelo que os fornecedores fazem, como cancelar voos ou alterar preços, nem por prejuízos causados por dados incorretos que nos tenha indicado ou por acontecimentos fora do nosso controlo.",
          "Nada nestes termos limita a nossa responsabilidade por morte ou danos pessoais, dolo ou culpa grave, ou por qualquer outra situação em que a lei não permita essa limitação, nem os seus direitos legais quando um serviço digital é defeituoso.",
        ] },
        { id: "complaints", title: "Reclamações e litígios", body: [
          `Escreva primeiro para ${mail}, para podermos tentar resolver o problema.`,
          ...(C.complaintsBook ? ["Também pode reclamar no [Livro de Reclamações eletrónico](https://www.livroreclamacoes.pt)."] : []),
          "Os consumidores podem recorrer a uma entidade de resolução alternativa de litígios. Para a nossa morada em Cascais, é o [Centro de Arbitragem de Conflitos de Consumo de Lisboa](https://www.centroarbitragemlisboa.pt), Rua dos Douradores, 116, 2.º, 1100-207 Lisboa. Encontra outras em [consumidor.gov.pt](https://www.consumidor.gov.pt).",
        ] },
        { id: "law", title: "Lei e tribunais", body: [
          "Aplica-se a lei portuguesa. Se for consumidor, mantém também a proteção das leis imperativas do país onde vive, como as leis de defesa do consumidor da África do Sul, da Austrália ou do Brasil, e pode recorrer aos tribunais desse país.",
          "**Na Austrália**, a lei do consumidor (Australian Consumer Law) dá aos consumidores garantias que nada nestes termos exclui ou limita. Entre outras coisas, temos de prestar o serviço com o devido cuidado e competência, e pode ter direito a um reembolso se houver um problema grave.",
          "**No Brasil**, o Código de Defesa do Consumidor permite aos consumidores desistir de uma compra feita pela internet no prazo de 7 dias. Nada nestes termos exclui ou limita os direitos que ele lhe dá.",
        ] },
        { id: "changes", title: "Privacidade e alterações", body: [
          "A nossa [Política de Privacidade](/privacy) e a nossa [Política de Cookies](/cookies) explicam como tratamos os seus dados.",
          "Podemos atualizar estes termos. A versão em vigor quando comprou mantém-se válida para essa compra. Se alguma parte destes termos não for válida, o resto continua a aplicar-se.",
        ] },
      ],
    },
    cookies: {
      title: "Política de Cookies",
      description: "Que cookies a Travelfolio utiliza. Não temos cookies de publicidade nem de rastreio.",
      intro: [
        "Os cookies são pequenos ficheiros que um site guarda no seu dispositivo. **A Travelfolio não utiliza cookies de publicidade, de análise nem de rastreio**, pelo que não mostramos um aviso de cookies. Os poucos cookies indicados abaixo são necessários para algo que pediu ou para manter o site seguro.",
      ],
      sections: [
        { id: "ours", title: "Os nossos cookies", body: [
          { head: ["Nome", "O que faz", "Quanto tempo dura"], rows: [
            ["lang", "Memoriza o idioma que escolheu. Só é criado quando utiliza o seletor de idioma", "1 ano"],
            ["tf_admin", "Mantém a sessão da nossa equipa na área de administração. Os clientes nunca o recebem", "Até ao fim da sessão"],
          ] },
        ] },
        { id: "others", title: "Cookies de outras empresas", body: [
          { head: ["Quem", "O que faz", "Quanto tempo dura"], rows: [
            ["Cloudflare, que protege o nosso alojamento", "Pode criar cookies de segurança, como __cf_bm, para distinguir pessoas de robôs maliciosos", "Cerca de 30 minutos, no caso de __cf_bm"],
            ["Stripe, na sua própria página de pagamento", "Processa o pagamento e previne fraudes. Cria estes cookies no site da Stripe, não no nosso", "Consulte a [política de cookies da Stripe](https://stripe.com/legal/cookies-policy)"],
          ] },
          "Quando segue uma ligação para uma companhia aérea, um hotel ou um site de reservas, esse site tem os seus próprios cookies e pede o seu próprio consentimento. Pode registar que veio da Travelfolio, para que nos possa ser paga uma comissão.",
        ] },
        { id: "counting", title: "Como contamos as visitas", body: [
          "Contamos as visitas, as verificações de orçamento e o anúncio ou site de origem como totais diários. Fazemo-lo sem cookies, sem guardar nada no seu dispositivo e sem conservar o seu endereço de internet. Verificamos no nosso próprio servidor a que país pertence e guardamos apenas o total de cada mercado.",
        ] },
        { id: "control", title: "As suas escolhas", body: [
          "Pode apagar ou bloquear os cookies nas definições do seu navegador. A Travelfolio continua a funcionar, mas não memoriza o seu idioma, e pode aparecer uma verificação de segurança com mais frequência.",
          "Se um dia quisermos utilizar cookies que não sejam estritamente necessários, pediremos primeiro o seu consentimento.",
        ] },
        { id: "contact", title: "Perguntas", body: [
          `Escreva para ${mail}. A nossa [Política de Privacidade](/privacy) explica como tratamos os dados pessoais.`,
        ] },
      ],
    },
  },
};
