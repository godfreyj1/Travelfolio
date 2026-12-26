/**
 * Trip texts made by the planner (option titles, flight and hotel notes, tips, checks,
 * error messages). Orders keep them in English, which staff also work in, and they are
 * translated when shown. So one order reads correctly in both languages.
 * A text that isn't listed here, such as one a colleague typed, is shown as it is.
 */
import { fmt } from "@/lib/currency";
import { plain, type Lang, type Messages } from "@/lib/i18n";
import { isCityName } from "@/lib/world";
import { PT_CITIES } from "./pt-cities";
import { PT_FORMS } from "./pt-forms";
import { PT_PAGES } from "./pt-pages";
import { PT_SIGHTS } from "./pt-sights";

/**
 * {name} stands for the changing part, which is translated too if it is a known text.
 * {name|em}, {name|para} and {name|de} add the right preposition to a place (em Lisboa, no Porto).
 */
export const PT_STORED: Messages = {
  // Options
  "Recommended plan (balanced)": "Plano recomendado (equilibrado)",
  "Option A: upgrade flight, trim stay": "Opção A: melhor voo, hotel mais simples", "Option A: same cabin, cheaper stay": "Opção A: mesma classe, alojamento mais barato", "Option A: upgrade flight": "Opção A: melhor voo",
  "Option B: better stay, split cabin": "Opção B: melhor alojamento, classes diferentes", "Option B: better stay": "Opção B: melhor alojamento",
  "Closest possible plan": "Plano mais próximo possível", "Closest possible (over your cap)": "O mais próximo possível (acima do seu limite)", "Lowest possible": "O mais barato possível",
  "{cabin} return": "{cabin}, ida e volta", "{cabin} long-haul": "{cabin} no longo curso", "{out} outbound, {home} home": "{out} na ida, {home} no regresso",
  "Not included": "Não incluído", "Held back for fare/FX drift before checkout": "Reservado para variações de tarifas e câmbio até à compra",
  "travel insurance allowance {n}": "estimativa para seguro de viagem {n}", "meals & spending money {n}": "refeições e dinheiro de bolso {n}", "seat selection {n}": "escolha de lugares {n}",

  // Flights
  "Nonstop airline (estimate)": "Companhia com voo direto (estimativa)", "Airline via a hub (estimate)": "Companhia com escala (estimativa)",
  "Airline via a hub, short connection (estimate)": "Companhia com escala curta (estimativa)", "Budget airlines, 2 connections (estimate)": "Companhias de baixo custo, 2 escalas (estimativa)",
  "{x} (separate ticket)": "{x} (bilhete separado)",
  "{x}, nonstop": "{x}, sem escalas", "{x}, {n} stop, {c} connection": "{x}, {n} escala de {c}", "{x}, {n} stops, {c} connections": "{x}, {n} escalas de {c}", "{x}, {n} stop": "{x}, {n} escala", "{x}, {n} stops": "{x}, {n} escalas",

  // Hotels, transport and car
  "{n}-star hotel in {city}": "Hotel de {n} estrelas {city|em}", "central, walkable to main sights": "no centro, perto dos principais pontos turísticos a pé", "near a main rail or transit stop": "perto de uma estação principal de comboio ou metro",
  "about {n} minutes' walk to {place}": "a cerca de {n} minutos a pé ({place})", "about {n} minutes by public transport to {place}": "a cerca de {n} minutos de transportes públicos ({place})",
  "{city} centre": "centro {city|de}", "{city}: {n}★, {where}": "{city}: {n}★, {where}",
  "Airport rail/bus + local transit cards ({n} days: {cities})": "Comboio ou autocarro do aeroporto + passes de transportes locais ({n} dias: {cities})",
  "You arrange transport as needed (allowance for airport trips and {n} days of local travel)": "Trata dos transportes conforme precisar (estimativa para as viagens do aeroporto e {n} dias de deslocações locais)",
  "Private airport transfers + local transit cards ({n} days)": "Transfers privados do aeroporto + passes de transportes locais ({n} dias)",
  "Train {a} → {b}": "Comboio {a} → {b}", "Coach/transfer {a} → {b}": "Autocarro ou transfer {a} → {b}", "Short flight {a} → {b}": "Voo curto {a} → {b}", "Ferry {a} → {b}": "Ferry {a} → {b}",
  "{car}, {gearbox}: {a} → {b}": "{car}, {gearbox}: {a} → {b}", "manual": "manual", "automatic": "automático",
  "{city} airport {when}": "aeroporto {city|de} {when}", "{city} city centre {when}": "centro {city|de} {when}",
  "{n} days × {car}, {gearbox} {price}": "{n} dias × {car|car}, {gearbox} {price}", "{n} day × {car}, {gearbox} {price}": "{n} dia × {car|car}, {gearbox} {price}",
  "Airport location fee {n}": "Taxa de aeroporto {n}", "One-way fee (cross-border) {n}": "Taxa de devolução noutro país {n}", "One-way fee {n}": "Taxa de devolução noutro local {n}", "Young driver fee {n}": "Taxa de jovem condutor {n}",
  "{k} child seats {n}": "{k} cadeiras de criança {n}", "{k} child seat {n}": "{k} cadeira de criança {n}", "GPS {n}": "GPS {n}", "Additional driver {n}": "Condutor adicional {n}", "Zero-excess cover {n}": "Cobertura sem franquia {n}", "Fuel & tolls allowance {n}": "Estimativa para combustível e portagens {n}",

  // Budget check verdicts
  "Your budget works with room to spare in the cabin class and hotel level you chose.": "O seu orçamento chega e sobra para a classe de voo e o nível de hotel que escolheu.",
  "It fits, but only just.": "Chega, mas à justa.", "A Blueprint will show you where to trade off to stay safely under.": "Um Blueprint mostra-lhe onde pode ajustar para ficar abaixo do limite com segurança.",
  "Your cabin class or hotel level doesn't fit this budget, but the trip does with a lower one.": "A classe de voo ou o nível de hotel que escolheu não cabe neste orçamento, mas a viagem é possível com um nível inferior.", "A Blueprint will show the closest trade-offs.": "Um Blueprint mostra as alternativas mais próximas.",
  "Even the cheapest version of this trip is above your cap.": "Mesmo a versão mais barata desta viagem ultrapassa o seu limite.", "Try more budget, fewer days or cities, or another destination.": "Experimente um orçamento maior, menos dias ou cidades, ou outro destino.",
  "We couldn't find direct flights for this routing.": "Não encontrámos voos diretos para este percurso.", "Choose \"flexible routing\" to include connections of 90 minutes or more.": "Escolha \"Flexível\" para incluir escalas de 90 minutos ou mais.",
  "We couldn't find flights that meet the connection rules on this route.": "Não encontrámos voos nesta rota que cumpram as regras de escalas.",

  "We couldn't find direct flights from {city} for this trip.": "Não encontrámos voos diretos {city|de} para esta viagem.", "Choose \"flexible routing\" to connect through a larger airport such as {city}.": "Escolha \"Flexível\" para fazer escala num aeroporto maior, como o {city|de}.",
  "Trips start in Portugal, South Africa, Australia or Brazil for now.": "Por agora, as viagens começam em Portugal, na África do Sul, na Austrália ou no Brasil.", "Choose a departure city from the list.": "Escolha uma cidade de partida da lista.",
  "Connect through {city}": "Escala {city|em}",
  "We expect no direct flight from {a} to {b}, so the price allows for a flight through a larger airport such as {c}.": "Não contamos com um voo direto {a|de} para {b}, por isso o preço inclui um voo com escala num aeroporto maior, como o {c|de}.",
  "Book the whole journey on one ticket: if the first flight is late, the airline should then get you onto a later one.": "Reserve toda a viagem num só bilhete: se o primeiro voo se atrasar, a companhia deverá colocá-lo num voo posterior.",

  // Tips on dates and season
  "Peak season in {place}": "Época alta {place|em}", "Good-value season in {place}": "Época mais barata {place|em}",
  "Your dates fall in {place}'s busiest months, so hotels and flights cost more (our estimates add about 25% to hotels and 15% to flights).": "As suas datas calham nos meses de maior procura {place|em}, por isso os hotéis e os voos são mais caros (as nossas estimativas somam cerca de 25% aos hotéis e 15% aos voos).",
  "Best-value months are usually {months}.": "Os meses mais vantajosos costumam ser: {months}.",
  "Your dates fall in a quieter, cheaper time for {place}.": "As suas datas calham numa altura mais calma e barata {place|em}.", "Check opening hours and weather for this time of year.": "Confirme os horários e o clima nesta altura do ano.",
  "Leaving on a {day} could be cheaper": "Partir {day|dia} pode ficar mais barato",
  "Within your ±{n}-day flexibility, leaving on {a} {adate} is often cheaper than {b} {bdate}.": "Dentro da sua flexibilidade de ±{n} dias, partir {a|dia}, {adate}, costuma ser mais barato do que {b|dia}, {bdate}.",
  "Estimated saving around {amount} on flights, based on typical weekday patterns rather than live fares.": "Poupança estimada de cerca de {amount} nos voos, com base nos padrões habituais por dia da semana e não em tarifas em tempo real.",
  "Jan": "janeiro", "Feb": "fevereiro", "Mar": "março", "Apr": "abril", "May": "maio", "Jun": "junho", "Jul": "julho", "Aug": "agosto", "Sep": "setembro", "Oct": "outubro", "Nov": "novembro", "Dec": "dezembro",
  "Sunday": "domingo", "Monday": "segunda-feira", "Tuesday": "terça-feira", "Wednesday": "quarta-feira", "Thursday": "quinta-feira", "Friday": "sexta-feira", "Saturday": "sábado",

  // Money and plugs
  "Money and plugs in {place}": "Dinheiro e tomadas {place|em}", "Currency: {x}.": "Moeda: {x}.", "Plugs: {x}.": "Tomadas: {x}.", "Tipping: {x}.": "Gorjetas: {x}.",
  "Use a card without foreign transaction fees and always pay in the local currency when a card machine offers a conversion.": "Use um cartão sem comissões em moeda estrangeira e, se o terminal oferecer conversão, pague sempre na moeda local.",
  "Euro (EUR)": "euro (EUR)", "Rand (ZAR)": "rand (ZAR)", "Pound (GBP)": "libra (GBP)", "Lira (TRY)": "lira (TRY)", "Dirham (AED)": "dirham (AED)", "Yen (JPY)": "iene (JPY)", "Baht (THB)": "baht (THB)", "Rupee (MUR)": "rupia (MUR)", "Real (BRL)": "real (BRL)", "Dollar (USD)": "dólar (USD)", "Dollar (SGD)": "dólar (SGD)", "Shilling (TZS); USD widely used": "xelim (TZS); o dólar americano é muito usado",
  "Type {x}": "tipo {x}", "Types M and N (some C)": "tipos M e N (alguns C)", "Types F and L": "tipos F e L", "Types A and B (100V)": "tipos A e B (100 V)", "Types A and B (120V)": "tipos A e B (120 V)", "Types A, B, C and O": "tipos A, B, C e O", "Types C and G": "tipos C e G", "Types C and N": "tipos C e N", "Types D and G": "tipos D e G",
  "Optional; round up or 5–10% in restaurants": "opcionais; arredonde ou deixe 5 a 10% nos restaurantes", "10–15% in restaurants; tip car guards and fuel attendants": "10 a 15% nos restaurantes; dê também aos guardas de carros e a quem o atende na bomba de gasolina", "10–12.5% if service isn't already added": "10 a 12,5% se o serviço não estiver incluído",
  "Service included; round up for good service": "serviço incluído; arredonde se tiver sido bem atendido", "Optional; 5–10% for good service": "opcionais; 5 a 10% por um bom serviço", "Often a cover charge (coperto); tipping optional": "é comum cobrarem couvert (coperto); a gorjeta é opcional", "Optional; round up or 5–10%": "opcionais; arredonde ou deixe 5 a 10%", "5–10% in restaurants": "5 a 10% nos restaurantes",
  "10% if service isn't included": "10% se o serviço não estiver incluído", "Not expected; can cause confusion": "não se espera; pode causar confusão", "Small tips appreciated; 10% in nicer restaurants": "pequenas gorjetas são bem-vindas; 10% em restaurantes melhores", "Optional; 5–10%": "opcionais; 5 a 10%", "10% service usually added to the bill": "10% de serviço, normalmente já na conta",
  "18–20% in restaurants is expected": "nos restaurantes esperam-se 18 a 20%", "Not expected; service charge usually added": "não se espera; a taxa de serviço costuma estar incluída", "About 10%; tip guides and drivers": "cerca de 10%; dê também aos guias e motoristas",
  "City tourist tax is paid in cash at many hotels.": "Em muitos hotéis, a taxa turística municipal paga-se em dinheiro.", "Prices change quickly with the exchange rate.": "Os preços mudam depressa com a taxa de câmbio.", "Dress modestly in public places and during Ramadan.": "Vista-se de forma discreta em locais públicos e durante o Ramadão.",
  "Cash is still common; get an IC transit card on arrival.": "O dinheiro ainda é muito usado; compre um cartão de transportes IC à chegada.", "Cover shoulders and knees at temples.": "Cubra os ombros e os joelhos nos templos.", "Prices are shown before sales tax.": "Os preços são apresentados sem o imposto sobre vendas.",

  // Watch-outs
  "Before you collect the hire car": "Antes de levantar o carro alugado", "Traffic drives on the left here.": "Aqui conduz-se pela esquerda.",
  "Bring your licence and check whether you need an International Driving Permit.": "Leve a sua carta de condução e verifique se precisa de uma Licença Internacional de Condução.",
  "The main driver needs a credit card (not debit) in their own name for the deposit, which can be large.": "O condutor principal precisa de um cartão de crédito (não de débito) em seu nome para a caução, que pode ser elevada.",
  "Photograph the car at pick-up and return it with the agreed fuel level.": "Fotografe o carro no levantamento e devolva-o com o nível de combustível combinado.", "Automatics are scarcer here, so book early.": "Aqui há menos carros automáticos, por isso reserve cedo.", "Confirm the one-way fee before you pay.": "Confirme a taxa de devolução noutro local antes de pagar.",
  "Costs that catch travellers out": "Custos que apanham os viajantes desprevenidos",
  "Checked-bag and seat fees, resort or city taxes paid at the hotel, card conversion fees, airport transport at night when trains stop, and visa or travel-authorisation fees.": "Taxas de bagagem de porão e de lugares, taxas turísticas pagas no hotel, comissões de conversão do cartão, transporte do aeroporto à noite, quando já não há comboios, e taxas de visto ou de autorização de viagem.",
  "Your Blueprint already counts bags and hotel taxes; check the rest before you book.": "O seu Blueprint já inclui as malas e as taxas de hotel; confirme o resto antes de reservar.",
  "Travel insurance isn't in your budget": "O seguro de viagem não está no seu orçamento", "You chose not to include insurance.": "Escolheu não incluir seguro.",
  "We strongly recommend cover for medical costs, cancellation and missed connections; it usually costs a few percent of the trip.": "Recomendamos vivamente uma cobertura para despesas médicas, cancelamento e perda de ligações; costuma custar uma pequena percentagem da viagem.",
  "Separate tickets need longer gaps": "Bilhetes separados precisam de intervalos maiores", "If your flights are on separate tickets, an airline won't rebook you when an earlier flight is late.": "Se os seus voos estiverem em bilhetes separados, a companhia aérea não lhe marca outro voo quando o anterior se atrasa.",
  "Leave at least 3 hours (or a night) between them, and buy insurance that covers missed connections.": "Deixe pelo menos 3 horas (ou uma noite) entre eles e faça um seguro que cubra a perda de ligações.",
  "Know your rights if a flight is delayed or cancelled": "Conheça os seus direitos se um voo se atrasar ou for cancelado",
  "Flights departing the EU (and EU airlines flying into it) fall under EU261: you can be owed care, rebooking and, for long delays, compensation.": "Os voos que partem da UE (e os de companhias da UE com destino à UE) estão abrangidos pelo Regulamento (CE) n.º 261/2004: pode ter direito a assistência, a outro voo e, em atrasos longos, a uma indemnização.",
  "Keep receipts and ask the airline in writing.": "Guarde os recibos e faça o pedido à companhia aérea por escrito.",
  "If something goes wrong": "Se algo correr mal",
  "Save your booking references offline, keep the hotel's phone number handy, and for strikes or weather check the airline app first: rebooking yourself there is usually faster than the queue.": "Guarde as referências das reservas no telemóvel, para consultar sem internet, e tenha à mão o número do hotel. Em caso de greve ou mau tempo, veja primeiro a aplicação da companhia aérea: remarcar por aí costuma ser mais rápido do que esperar na fila.",
  "Assisted-booking customers can message us for help re-planning within budget.": "Os clientes da Reserva Assistida podem escrever-nos para pedir ajuda a replanear dentro do orçamento.",
  "You fly home from your first city": "O voo de regresso parte da primeira cidade", "Because your flights are a return, you'll travel back to the first city on your last day.": "Como os seus voos são de ida e volta pela mesma cidade, terá de voltar à primeira cidade no último dia.",
  "Allow plenty of time, or choose an open-jaw ticket (home from your last city) to save the journey.": "Conte com bastante tempo ou escolha um bilhete com regresso da última cidade, para evitar essa deslocação.",

  // Automatic checks
  "No flights met the routing and connection rules.": "Nenhum voo cumpre as regras de percurso e de escalas.", "Every line adds up to the totals shown.": "Todas as parcelas correspondem aos totais apresentados.", "A total doesn't match its lines.": "Há um total que não corresponde às parcelas.",
  "The recommended plan is under your cap, including the buffer.": "O plano recomendado fica abaixo do seu limite, já com a margem.", "Even the closest plan is over the cap.": "Mesmo o plano mais próximo ultrapassa o limite.",
  "Every connection is at least {n} minutes.": "Todas as escalas têm pelo menos {n} minutos.", "A connection is shorter than {n} minutes.": "Há uma escala com menos de {n} minutos.",
  "All flights are direct, as you asked.": "Todos os voos são diretos, como pediu.", "Connections allowed, as you asked.": "São permitidas escalas, como pediu.", "A flight has a stop although you asked for direct only.": "Há um voo com escala, embora tenha pedido apenas voos diretos.",
  "Your first hotel night starts on {date}, the day you land.": "A primeira noite de hotel começa a {date}, o dia em que aterra.", "The first hotel check-in doesn't match the day the flight lands.": "A entrada no primeiro hotel não coincide com o dia em que o voo aterra.",
  "A hotel is booked for all {n} nights from landing to departure.": "Há hotel previsto para as {n} noites, da chegada à partida.", "Some nights have no hotel, or a night is paid twice.": "Há noites sem hotel ou uma noite paga duas vezes.",
  "The car is collected and returned within your trip.": "O carro é levantado e devolvido durante a sua viagem.", "The car dates fall outside the trip.": "As datas do carro ficam fora da viagem.",
  "Test-mode fare from our flight supplier, not a bookable live price.": "Tarifa de teste do nosso fornecedor de voos, não um preço real que possa reservar.", "Confirm the price on the booking link before you pay.": "Confirme o preço na ligação de reserva antes de pagar.",
  "Live price from {x}.": "Preço em tempo real de {x}.", "Prices can still change until you book.": "Os preços ainda podem mudar até reservar.",
  "Price is a Travelfolio estimate.": "O preço é uma estimativa da Travelfolio.", "Journey times from {x}; price is a Travelfolio estimate.": "Tempos de viagem de {x}; o preço é uma estimativa da Travelfolio.", "Confirm it on the booking link before you pay.": "Confirme-o na ligação de reserva antes de pagar.",
  "General guidance only.": "Apenas orientação geral.", "Confirm with the official government or airline source before you travel.": "Confirme junto da fonte oficial do governo ou da companhia aérea antes de viajar.",

  // Plan written without the AI
  "Fly to {city}": "Voo para {city}", "Arrive in {city}": "Chegada: {city}", "Departure": "Partida", "Explore {city}": "Um dia {city|em}", "{a} → {b}": "{a} → {b}",
  "Check in at the airport about 3 hours before departure.": "Faça o check-in no aeroporto cerca de 3 horas antes da partida.", "Long-haul flight; rest on board.": "Voo de longo curso; descanse a bordo.", "Overnight on the plane.": "Noite no avião.", "No hotel needed tonight.": "Esta noite não precisa de hotel.",
  "Flight arrives; airport transfer to hotel.": "Chegada do voo; transfer do aeroporto para o hotel.", "Check in, short walk around the hotel neighbourhood.": "Check-in e um pequeno passeio pela zona do hotel.", "Early dinner nearby.": "Jantar cedo ali perto.",
  "Check out; leave luggage at the hotel.": "Check-out; deixe a bagagem no hotel.", "Transfer to the airport with a 3-hour buffer before departure.": "Transfer para o aeroporto, com 3 horas de margem antes da partida.", "Flight home.": "Voo de regresso.",
  "Check out and travel to {city} ({how}, about {n}h).": "Check-out e viagem para {city} ({how}, cerca de {n} h).", "Check out and travel to {city} ({how}).": "Check-out e viagem para {city} ({how}).", "Check out and travel to {city}.": "Check-out e viagem para {city}.",
  "Check in and walk the area around your {city} hotel.": "Check-in e passeio pela zona do seu hotel {city|em}.", "Dinner near the hotel.": "Jantar perto do hotel.",
  "{thing} (pre-booked).": "{thing} (com reserva prévia).", "Free neighbourhood walk.": "Passeio gratuito pelo bairro.", "Markets, parks and viewpoints in the same area.": "Mercados, parques e miradouros na mesma zona.", "Dinner in the neighbourhood.": "Jantar no bairro.",
  "Most countries require 3–6 months' validity beyond your return date.": "A maioria dos países exige 3 a 6 meses de validade além da data de regresso.", "Confirm with the destination's official government site.": "Confirme no site oficial do governo do destino.",
  "Check the visa rules for {x} passport holders on the destination's official government site before booking.": "Antes de reservar, consulte as regras de visto para o seu passaporte ({x}) no site oficial do governo do destino.",
  "Check airside-transit rules for each layover airport with your airline before booking.": "Antes de reservar, confirme com a companhia aérea as regras de trânsito em cada aeroporto de escala.",
  "Included in the lodging line (for example {amount} per room per night in {city}, paid at the property).": "Incluída no alojamento (por exemplo, {amount} por quarto e por noite {city|em}, paga no hotel).", "None expected; to be confirmed.": "Não se prevê nenhuma; a confirmar.",

  // Problems with a form
  "Choose a destination": "Escolha um destino", "Trips need to be at least 2 days": "A viagem tem de ter pelo menos 2 dias", "Trips can be up to 60 days": "A viagem pode ter até 60 dias", "Add at least two cities": "Acrescente pelo menos duas cidades",
  "Car drop-off must be after pick-up": "A devolução do carro tem de ser depois do levantamento", "Car pick-up can't be before your trip starts": "O levantamento do carro não pode ser antes do início da viagem", "Car drop-off is after your trip ends": "A devolução do carro é depois do fim da viagem",
  "There is no flight to {city} from where you start, because both use the same airport.": "Não há voo entre o local de partida e {city}, porque usam o mesmo aeroporto.", "Choose another first and last city.": "Escolha outra primeira e última cidade.",
  "Unknown destination": "Destino desconhecido", "Invalid input": "Dados inválidos", "Invalid details": "Dados inválidos", "Check the form.": "Verifique o formulário.",
  "This plan has changed or was already answered. Refresh the page.": "Este plano mudou ou já foi respondido. Atualize a página.", "Enter a valid email address.": "Introduza um endereço de email válido.",
  "Too many tries. Please wait an hour, or write to us.": "Demasiadas tentativas. Aguarde uma hora ou escreva-nos.", "We still couldn't send it. Check the address, or try again in a few minutes.": "Ainda não conseguimos enviar. Verifique o endereço ou tente de novo daqui a alguns minutos.",
  "The free recheck was already used, or the 48 hours are over. Refresh the page.": "A verificação gratuita já foi utilizada ou as 48 horas terminaram. Atualize a página.", "We couldn't reach our suppliers. Your free recheck isn't used up: try again in a few minutes.": "Não conseguimos contactar os nossos fornecedores. A sua verificação gratuita não foi gasta: tente de novo daqui a alguns minutos.",
  "We couldn't build a preview for this trip.": "Não conseguimos criar uma pré-visualização para esta viagem.", "Order not found": "Pedido não encontrado", "Order already paid": "Este pedido já foi pago", "Enter your full name": "Introduza o seu nome completo", "Assisted Booking isn't on sale at the moment. Refresh the page to buy the Trip Blueprint.": "A Reserva Assistida não está à venda neste momento. Atualize a página para comprar o Blueprint de viagem.", "Tick both boxes above the pay button to continue.": "Assinale as duas caixas acima do botão de pagamento para continuar.",
  "Enter your phone number so we can call you.": "Indique o seu número de telefone para lhe podermos ligar.", "Demo payments are switched off on this site.": "Os pagamentos de demonstração estão desligados neste site.", "Payment could not be started.": "Não foi possível iniciar o pagamento.",
  "Choose the country you live in": "Escolha o país onde vive", "Enter your phone number with the country code, such as +351 or +27": "Indique o número de telefone com o indicativo do país, como +351 ou +27", "Enter your company's VAT or tax number, or untick the business box": "Indique o NIF ou o número de IVA da empresa, ou desmarque a opção de empresa",
  "Invalid email address": "Endereço de email inválido", "Too many tries.": "Demasiadas tentativas.", "Wait 15 minutes and try again.": "Aguarde 15 minutos e tente novamente.",
  "Enter your booking reference": "Indique a referência da reserva", "Enter the email address you booked with": "Indique o email que usou na compra",
  "We couldn't find a paid booking with that reference and email address.": "Não encontrámos uma reserva paga com essa referência e esse email.", "Check both and try again.": "Verifique os dois e tente novamente.",
  "No estimate data for {x}.": "Ainda não temos estimativas para {x}.", "Supported: see places.ts": "Escolha outro destino.",
};

const CARS: Messages = { Mini: "Mini", Economy: "Económico", Compact: "Compacto", Intermediate: "Intermédio", SUV: "SUV", Premium: "Premium", "People carrier": "Monovolume" };
/** Places that take an article in Portuguese; the rest have none (em Lisboa). */
const ARTICLE: Messages = {
  "Porto": "o", "Rio de Janeiro": "o", "Dubai": "o", "Algarve (Faro)": "o", "Reino Unido": "o", "Japão": "o", "Brasil": "o",
  "Cairo": "o", "Recife": "o", "Luxemburgo": "o", "Mónaco": "o",
  "Cidade do México": "a", "Cidade do Panamá": "a", "Cidade da Guatemala": "a", "Cidade do Kuwait": "a", "Cidade de Ho Chi Minh": "a", "Cidade do Quebeque": "a", "Haia": "a", "Corunha": "a", "Baía de Ha Long": "a", "Madeira (Funchal)": "a",
  "Cidade do Cabo": "a", "Maurícia": "a", "África do Sul": "a", "Turquia": "a", "Tailândia": "a", "Tanzânia": "a",
  "Países Baixos": "os", "Emirados Árabes Unidos": "os", "Estados Unidos": "os",
};
const article = (place: string, bare: string, joined: string) => (ARTICLE[place] ? `${joined}${ARTICLE[place]} ${place}` : `${bare} ${place}`);

const HOW: Record<string, (pt: string, english: string) => string> = {
  em: (p) => article(p, "em", "n"),
  de: (p) => article(p, "de", "d"),
  dia: (d) => `${/^(sábado|domingo)$/.test(d) ? "no" : "na"} ${d}`,
  car: (_, en) => CARS[en] ?? en,
};

const KNOWN: Messages = { ...PT_CITIES, ...PT_FORMS, ...PT_PAGES, ...PT_SIGHTS, ...PT_STORED };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Pieces with a fixed set of values, so that "{city} airport" can't swallow the car named in front of it. */
const PIECE: Messages = { "{gearbox}": "(manual|automatic)", "{city}": "([^:→()]+(?: \\([^():→]*\\))?)" };
/** Templates with the most fixed text come first, so a loose one like "{a} → {b}" can't win over an exact one. */
const PATTERNS = Object.entries(PT_STORED).filter(([en]) => en.includes("{")).map(([en, pt]) => ({
  names: [...en.matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
  re: new RegExp(`^${en.split(/(\{\w+\})/).map((x, i) => (i % 2 ? (PIECE[x] ?? "(.+?)") : escape(x))).join("")}$`),
  pt,
  fixed: en.replace(/\{\w+\}/g, "").length,
  // Numbers must be numbers, so "{n} days" can't swallow a sentence.
  numeric: [...en.matchAll(/\{(\w+)\}/g)].map((m) => m[1] === "n" || m[1] === "k"),
})).sort((a, b) => b.fixed - a.fixed);

const money = (s: string) => (/^€[\d,]+$/.test(s) ? fmt(Number(s.slice(1).replace(/,/g, "")), "EUR", "pt") : undefined);

/** The Portuguese for a stored text, or undefined when it isn't one we know. */
function known(text: string): string | undefined {
  if (Object.hasOwn(KNOWN, text)) return KNOWN[text];
  if (isCityName(text)) return text;
  const amount = money(text);
  if (amount) return amount;
  const list = text.split(", ");
  if (list.length > 1 && !/, (manual|automatic)\b/.test(text)) { // the gearbox belongs to the car, not to a list
    const all = list.map(known);
    if (all.every((x) => x !== undefined)) return all.join(", ");
  }
  // "Uffizi Gallery (Florence)", also when either part has brackets of its own.
  if (text.endsWith(")")) for (let i = text.lastIndexOf(" ("); i > 0; i = text.lastIndexOf(" (", i - 1)) {
    const [thing, where] = [known(text.slice(0, i)), known(text.slice(i + 2, -1))];
    if (thing !== undefined && where !== undefined) return `${thing} (${where})`;
  }
  for (const p of PATTERNS) {
    const m = p.re.exec(text);
    if (!m || p.numeric.some((num, i) => num && !/^[\d.,–]+$/.test(m[i + 1]))) continue;
    if (p.names.some((name, i) => name === "city" && !isCityName(m[i + 1]))) continue;
    // Short templates fit many texts: only accept them where the pieces make sense.
    if (p.fixed <= 4 && !m.slice(1).some((v) => known(v) !== undefined)) continue;
    const values = Object.fromEntries(p.names.map((n, i) => [n, m[i + 1]]));
    return p.pt.replace(/\{(\w+)(?:\|(\w+))?\}/g, (_, n: string, how?: string) => {
      const pt = translate(values[n]);
      return how ? HOW[how](pt, values[n]) : pt;
    });
  }
  return undefined;
}

/** Lists and sentences are translated piece by piece, so an unknown piece doesn't hold back the rest. */
const SEPARATORS = [[" · ", " · "], [/(?<=[.!?])(?<!e\.g\.)\s+/, " "]] as const;

function translate(text: string): string {
  if (Object.hasOwn(KNOWN, text)) return KNOWN[text];
  for (const [at, join] of SEPARATORS) {
    const parts = text.split(at);
    if (parts.length > 1) return parts.map(translate).join(join);
  }
  const whole = known(text);
  if (whole !== undefined) return whole;
  const problem = /^([\w.]+): (.+)$/.exec(text); // a form field we have no message for
  return problem && /^(origin|destination|stops|carHire|departDate|days|flexDays|cabin|returnCabin|adults|childAges|rooms|budget|currency|hotelStars|country)\b/.test(text) ? `Verifique os dados do formulário (${problem[1]}).` : text;
}

/** Shows planner texts in the reader's language. */
export const sayer = (lang: Lang) => (lang === "pt" ? (text: string) => translate(text) : (text: string) => plain(text));
