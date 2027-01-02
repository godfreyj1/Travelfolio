/** The emails the site sends by itself, in every language. */
import { COMPANY as C } from "@/lib/company";
import { isPortuguese, type Lang } from "@/lib/i18n";
import type { Mail } from "@/lib/mail";
import type { Tier } from "@/lib/types";
import { LEGAL, type Block } from "./legal";

/** The whole terms, so the customer keeps the version they agreed to. */
const termsIn = (lang: Lang): Block[] => {
  const d = LEGAL[lang].pages.terms;
  return [`**${d.title}**`, ...d.intro, ...d.sections.flatMap((s) => [`**${s.title}**`, ...s.body])];
};
const mail = `[${C.email}](mailto:${C.email})`;
const seller = (lang: Lang) => `${C.name}, ${isPortuguese(lang) ? C.addressPt : C.address}. ${lang === "br" ? "Número fiscal português (NIF)" : "NIF"} ${C.taxNumber}. ${mail}`;

export interface Purchase { name: string; tier: Tier; trip: string; price: string; bookingRef: string; orderedAt: string; orderPath: string; startNow: boolean }

export function confirmationMail(lang: Lang, p: Purchase): Mail {
  const assisted = p.tier === "assisted";
  if (lang === "pt") return {
    subject: `Confirmação da sua compra ${p.bookingRef} · Travelfolio`,
    blocks: [
      `Olá, ${p.name}.`,
      "Obrigado pela sua compra. Recebemos o seu pagamento. Guarde este email: é a confirmação do seu contrato connosco.",
      { list: [
        `**O que comprou:** ${assisted ? "Reserva Assistida" : "Plano de viagem"}, ${p.trip}`,
        `**Preço pago, com o IVA aplicável:** ${p.price}`,
        `**Referência da reserva:** ${p.bookingRef}`,
        `**Data da compra:** ${p.orderedAt}`,
      ] },
      `[Abrir a página da sua viagem](${p.orderPath}). O seu Plano de viagem aparece aí assim que estiver pronto. Partilhe a ligação apenas com pessoas de confiança.`,
      "Quando o Plano de viagem abrir, reserve primeiro os voos, porque são os preços que mudam mais depressa. Durante 48 horas, pode pedir na página da viagem uma nova verificação gratuita dos preços que vieram dos nossos fornecedores e fazer uma alteração gratuita: o nível do alojamento ou as datas, até 3 dias.",
      ...(p.startNow ? [`**O que aceitou:** pediu que começássemos de imediato e aceitou que perde o direito de livre resolução de 14 dias ${assisted ? "quando a sua reserva orientada estiver concluída" : "quando o seu Plano de viagem for entregue"}.`] : []),
      `Enquanto tiver esse direito, pode [cancelar a sua compra aqui](/cancel?ref=${p.bookingRef}) ou escrever para ${mail}.`,
      `Vendido por ${seller(lang)}.`,
      "Seguem-se os termos que aceitou.",
      ...termsIn(lang),
    ],
  };
  if (lang === "br") return {
    subject: `Confirmação da sua compra ${p.bookingRef} · Travelfolio`,
    blocks: [
      `Olá, ${p.name}!`,
      "Obrigado pela sua compra. Recebemos seu pagamento. Guarde este e-mail: ele confirma seu contrato conosco.",
      { list: [
        `**O que você comprou:** ${assisted ? "Reserva Assistida" : "Plano de viagem"}, ${p.trip}`,
        `**Preço pago, com o IVA aplicável:** ${p.price}`,
        `**Referência da reserva:** ${p.bookingRef}`,
        `**Data da compra:** ${p.orderedAt}`,
      ] },
      `[Abrir a página da sua viagem](${p.orderPath}). Seu Plano de viagem aparece lá assim que estiver pronto. Compartilhe o link apenas com pessoas de confiança.`,
      "Quando o Plano de viagem abrir, reserve primeiro os voos, porque são os preços que mudam mais rápido. Durante 48 horas, você pode pedir na página da viagem uma nova verificação grátis dos preços que vieram dos nossos fornecedores e fazer uma mudança grátis: o nível da hospedagem ou as datas, em até 3 dias.",
      ...(p.startNow ? [`**O que você aceitou:** você pediu que começássemos imediatamente e aceitou que perde o direito de arrependimento de 14 dias ${assisted ? "quando sua reserva orientada for concluída" : "quando seu Plano de viagem for entregue"}.`] : []),
      `Enquanto tiver esse direito, você pode [cancelar sua compra aqui](/cancel?ref=${p.bookingRef}) ou escrever para ${mail}.`,
      `Vendido por ${seller(lang)}.`,
      "Abaixo estão os termos que você aceitou.",
      ...termsIn(lang),
    ],
  };
  return {
    subject: `Your purchase ${p.bookingRef} is confirmed · Travelfolio`,
    blocks: [
      `Hello ${p.name},`,
      "Thank you for your purchase. We've received your payment. Please keep this email: it confirms your contract with us.",
      { list: [
        `**What you bought:** ${assisted ? "Assisted Booking" : "Trip Blueprint"}, ${p.trip}`,
        `**Price paid, including any VAT:** ${p.price}`,
        `**Booking reference:** ${p.bookingRef}`,
        `**Date of purchase:** ${p.orderedAt}`,
      ] },
      `[Open your trip page](${p.orderPath}). Your Blueprint appears there as soon as it's ready. Share the link only with people you trust.`,
      "When your Blueprint opens, book the flights first, because their prices change fastest. For 48 hours, you can ask on your trip page for one free recheck of the prices that came from our suppliers, and make one free change: the level of stay, or your dates by up to 3 days.",
      ...(p.startNow ? [`**What you agreed to:** you asked us to start straight away, and accepted that you lose the 14-day right to cancel once ${assisted ? "your guided booking is finished" : "your Blueprint has been delivered"}.`] : []),
      `While you still have that right, you can [cancel your purchase here](/cancel?ref=${p.bookingRef}) or write to ${mail}.`,
      `Sold by ${seller(lang)}.`,
      "The terms you accepted follow.",
      ...termsIn(lang),
    ],
  };
}

export function copyMail(lang: Lang, p: { name: string; trip: string; bookingRef: string; orderPath: string }): Mail {
  return lang === "pt"
    ? { subject: `O seu Plano de viagem ${p.bookingRef} · Travelfolio`, blocks: [`Olá, ${p.name}.`, `[Abrir o seu Plano de viagem](${p.orderPath}): ${p.trip}.`, "Na página, pode imprimi-lo ou guardá-lo em PDF a partir do navegador. Partilhe a ligação apenas com pessoas de confiança, porque abre sem palavra-passe.", `Precisa de ajuda? Escreva para ${mail}.`] }
    : lang === "br"
    ? { subject: `Seu Plano de viagem ${p.bookingRef} · Travelfolio`, blocks: [`Olá, ${p.name}!`, `[Abrir seu Plano de viagem](${p.orderPath}): ${p.trip}.`, "Na página, você pode imprimi-lo ou salvá-lo em PDF pelo navegador. Compartilhe o link apenas com pessoas de confiança, porque ele abre sem senha.", `Precisa de ajuda? Escreva para ${mail}.`] }
    : { subject: `Your Blueprint ${p.bookingRef} · Travelfolio`, blocks: [`Hello ${p.name},`, `[Open your Blueprint](${p.orderPath}): ${p.trip}.`, "You can print the page or save it as a PDF from your browser. Share the link only with people you trust, because it opens without a password.", `Need help? Write to ${mail}.`] };
}

export function choiceMail(lang: Lang, p: { name: string; trip: string; bookingRef: string; orderPath: string }): Mail {
  return lang === "pt"
    ? { subject: `Precisamos da sua decisão sobre o Plano de viagem ${p.bookingRef} · Travelfolio`, blocks: [`Olá, ${p.name}.`, `A opção mais próxima que encontrámos para ${p.trip} não cumpre tudo o que pediu.`, `[Veja o que muda e decida](${p.orderPath}): aceite a opção para abrir o Plano de viagem completo, ou recuse-a e receba o reembolso total da taxa de planeamento.`, `Precisa de ajuda? Escreva para ${mail}.`] }
    : lang === "br"
    ? { subject: `Precisamos da sua decisão sobre o Plano de viagem ${p.bookingRef} · Travelfolio`, blocks: [`Olá, ${p.name}!`, `A opção mais próxima que encontramos para ${p.trip} não cumpre tudo o que você pediu.`, `[Veja o que muda e decida](${p.orderPath}): aceite a opção para abrir o Plano de viagem completo, ou recuse e receba o reembolso total da taxa de planejamento.`, `Precisa de ajuda? Escreva para ${mail}.`] }
    : { subject: `We need your decision on Blueprint ${p.bookingRef} · Travelfolio`, blocks: [`Hello ${p.name},`, `The closest plan we found for ${p.trip} doesn't meet everything you asked for.`, `[See what's different and choose](${p.orderPath}): accept the plan to open the full Blueprint, or decline it and get your planning fee back in full.`, `Need help? Write to ${mail}.`] };
}

export function cancelledMail(lang: Lang, p: { name: string; bookingRef: string; product: string; orderedAt: string; cancelledAt: string; refund: string; declined?: boolean }): Mail {
  return lang === "pt"
    ? { subject: `Recebemos o cancelamento da compra ${p.bookingRef} · Travelfolio`, blocks: [
      `Olá, ${p.name}.`,
      p.declined ? "Confirmamos que recusou a opção mais próxima que lhe propusemos e que a sua compra fica cancelada. Guarde este email." : "Confirmamos que recebemos a sua declaração de livre resolução. Guarde este email.",
      { list: [`**Referência da reserva:** ${p.bookingRef}`, `**Serviço:** ${p.product}`, `**Data da compra:** ${p.orderedAt}`, `**Cancelamento recebido em:** ${p.cancelledAt}`, `**Valor a reembolsar:** ${p.refund}`] },
      "Faremos o reembolso pelo meio de pagamento que utilizou, no prazo de 14 dias após esta data.",
      `Vendido por ${seller(lang)}.`,
    ] }
    : lang === "br"
    ? { subject: `Recebemos o cancelamento da compra ${p.bookingRef} · Travelfolio`, blocks: [
      `Olá, ${p.name}!`,
      p.declined ? "Confirmamos que você recusou a opção mais próxima que propusemos e que sua compra está cancelada. Guarde este e-mail." : "Confirmamos que recebemos sua comunicação de desistência. Guarde este e-mail.",
      { list: [`**Referência da reserva:** ${p.bookingRef}`, `**Serviço:** ${p.product}`, `**Data da compra:** ${p.orderedAt}`, `**Cancelamento recebido em:** ${p.cancelledAt}`, `**Valor a reembolsar:** ${p.refund}`] },
      "Faremos o reembolso pelo mesmo meio de pagamento que você usou, em até 14 dias após essa data.",
      `Vendido por ${seller(lang)}.`,
    ] }
    : { subject: `We've received your cancellation of ${p.bookingRef} · Travelfolio`, blocks: [
      `Hello ${p.name},`,
      p.declined ? "This confirms that you declined the closest plan we offered, and that your purchase is cancelled. Please keep this email." : "This confirms that we've received your notice to cancel. Please keep this email.",
      { list: [`**Booking reference:** ${p.bookingRef}`, `**Service:** ${p.product}`, `**Date of purchase:** ${p.orderedAt}`, `**Cancellation received:** ${p.cancelledAt}`, `**Refund:** ${p.refund}`] },
      "We'll refund you to the way you paid, within 14 days of that date.",
      `Sold by ${seller(lang)}.`,
    ] };
}

/** Sent once, only to people who asked for it. Says who we are and how to stop, as marketing rules ask. */
export function reminderMail(lang: Lang, p: { trip: string; orderPath: string; keptUntil: string; stopPath: string }): Mail {
  return lang === "pt"
    ? { subject: "O lembrete que pediu sobre a sua viagem · Travelfolio", blocks: [
      "Olá.",
      `Pediu-nos que lhe lembrássemos esta viagem: ${p.trip}. Ainda não comprou o Plano de viagem.`,
      `[Abrir a sua viagem](${p.orderPath}). Guardamo-la até ${p.keptUntil}. Depois, apagamo-la com os seus dados. Os preços podem ter mudado entretanto.`,
      "Se já não lhe interessa, não precisa de fazer nada. Este é o único lembrete sobre esta viagem.",
      `[Não quero receber mais lembretes](${p.stopPath})`,
      `Enviado por ${seller(lang)}.`,
    ] }
    : lang === "br"
    ? { subject: "O lembrete que você pediu sobre sua viagem · Travelfolio", blocks: [
      "Olá!",
      `Você pediu que lembrássemos você desta viagem: ${p.trip}. Você ainda não comprou o Plano de viagem.`,
      `[Abrir sua viagem](${p.orderPath}). Vamos guardá-la até ${p.keptUntil}. Depois disso, ela será apagada com seus dados. Os preços podem ter mudado nesse meio-tempo.`,
      "Se não tiver mais interesse, você não precisa fazer nada. Este é o único lembrete sobre esta viagem.",
      `[Não quero receber mais lembretes](${p.stopPath})`,
      `Enviado por ${seller(lang)}.`,
    ] }
    : { subject: "The reminder you asked for about your trip · Travelfolio", blocks: [
      "Hello,",
      `You asked us to remind you about this trip: ${p.trip}. You haven't bought the Blueprint yet.`,
      `[Open your trip](${p.orderPath}). We keep it until ${p.keptUntil}. After that we delete it with your details. Prices may have changed in the meantime.`,
      "If you're no longer interested, you don't need to do anything. This is the only reminder about this trip.",
      `[Stop reminders to this address](${p.stopPath})`,
      `Sent by ${seller(lang)}.`,
    ] };
}

/** Test bookings only for now, and it says so. A real one also needs our terms for selling flights: docs/FLIGHT-BOOKING.md. */
export function flightMail(lang: Lang, p: { airlineRef: string; flightRef: string; names: string[]; flights: string[]; price: string; pagePath: string }): Mail {
  return lang === "pt"
    ? { subject: `TESTE: os seus voos estão reservados (${p.airlineRef}) · Travelfolio`, blocks: [
      "**Isto é uma reserva de teste. Não foi emitido nenhum bilhete e não pode viajar com ela.**",
      { list: [`**Referência da companhia aérea:** ${p.airlineRef}`, `**A nossa referência:** ${p.flightRef}`, `**Passageiros:** ${p.names.join(", ")}`, `**Preço pago:** ${p.price}`] },
      { list: p.flights },
      `[Abrir a página da sua reserva](${p.pagePath}). Não partilhe esta ligação: mostra os nomes e a referência da companhia aérea.`,
      `Precisa de ajuda? Escreva para ${mail}.`,
    ] }
    : lang === "br"
    ? { subject: `TESTE: seus voos estão reservados (${p.airlineRef}) · Travelfolio`, blocks: [
      "**Esta é uma reserva de teste. Nenhuma passagem foi emitida e você não pode viajar com ela.**",
      { list: [`**Código da companhia aérea:** ${p.airlineRef}`, `**Nossa referência:** ${p.flightRef}`, `**Passageiros:** ${p.names.join(", ")}`, `**Preço pago:** ${p.price}`] },
      { list: p.flights },
      `[Abrir a página da sua reserva](${p.pagePath}). Não compartilhe este link: ele mostra os nomes e o código da companhia aérea.`,
      `Precisa de ajuda? Escreva para ${mail}.`,
    ] }
    : { subject: `TEST: your flights are booked (${p.airlineRef}) · Travelfolio`, blocks: [
      "**This is a test booking. No ticket was issued, and you can't travel with it.**",
      { list: [`**Airline reference:** ${p.airlineRef}`, `**Our reference:** ${p.flightRef}`, `**Passengers:** ${p.names.join(", ")}`, `**Price paid:** ${p.price}`] },
      { list: p.flights },
      `[Open your booking page](${p.pagePath}). Don't share this link: it shows the names and the airline reference.`,
      `Need help? Write to ${mail}.`,
    ] };
}
