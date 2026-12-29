/**
 * English legal texts. Keep in step with pt.ts (legal.test.ts checks that both have the same sections).
 * Every statement about data describes what the code does today; change the text when the code changes.
 */
import { COMPANY as C } from "@/lib/company";
import type { LegalTexts } from "./types";

const mail = `[${C.email}](mailto:${C.email})`;

export const en: LegalTexts = {
  updatedLabel: "Last updated",
  contents: "On this page",
  draft: "**Draft.** Lawyers for Portugal, South Africa, Australia and Brazil still have to review this text before launch.",
  pages: {
    privacy: {
      title: "Privacy Policy",
      description: "What personal data Travelfolio collects, why, who receives it, how long we keep it and what your rights are.",
      intro: [
        "This policy explains what Travelfolio does with your personal data when you use this website or buy from us.",
        { list: [
          "We use your details to plan your trip, take payment for our planning fee, issue your invoice and answer you.",
          "We don't sell your data, and we don't use advertising or tracking cookies.",
          "We never see your full card number, and we never ask for your passport number.",
          "You can ask for a copy of your data, or ask us to delete it, at any time.",
        ] },
      ],
      sections: [
        { id: "who", title: "Who is responsible", body: [
          `Travelfolio is run by **${C.name}**, ${C.address}, tax number (NIF) ${C.taxNumber}. We decide how your data is used, which makes us the "controller" under the EU's General Data Protection Regulation (GDPR) and the "responsible party" under South Africa's Protection of Personal Information Act (POPIA).`,
          `For anything about your data, write to ${mail}.`,
        ] },
        { id: "what", title: "What we collect and why", body: [
          "Most of this comes from you. The billing address and card country come from Stripe, our payment company, after you pay.",
          { head: ["Data", "Why we use it", "Legal basis (GDPR)"], rows: [
            ["**Your trip**: cities, dates, budget, cabin, type and level of stay, number of adults, children's ages, type of holiday, reason for travel, hire car choices and the main driver's age", "To check your budget and build your Blueprint", "Steps you ask for before a contract, and the contract"],
            ["**You**: name, email, passport nationality (and a second one if you add it), country you live in, language, travel preferences, notes you write", "To build your Blueprint, prepare entry notes for your nationality and contact you about your order", "Contract"],
            ["**Reminder**: your email address, if you ask us to remind you about a trip you haven't bought", "To send you one email 24 hours after you made the trip. A link in it stops all reminders", "Your consent, which you can withdraw at any time"],
            ["**Assisted Booking only**: phone number, best time to call, notes of our calls", "To call you and guide you through booking", "Contract"],
            ["**Invoice details**: billing name, address and tax number, if you give them", "To issue your invoice. An EU VAT number is also checked in the EU's VIES service", "Legal obligation"],
            ["**Payment**: amount, date, payment reference, refunds, what you agreed to at checkout, your answer if we offer you a trade-off, and your notice if you cancel", "To confirm your purchase, prove what was agreed, keep our accounts and make refunds", "Contract and legal obligation"],
            ["**Proof of your country**: the country you give us, billing address, country of your card, and your internet (IP) address with the country it belongs to", "To charge the right VAT and prove it to the tax authorities", "Legal obligation"],
            ["**Technical data**: your internet address and basic request details", "To deliver the site, keep it secure, stop abuse and choose the language on a first visit", "Our legitimate interest in a safe site that works"],
            ["**Visit counts**: daily totals of visits by country, budget checks, destinations, and the ad or website people came from", "To see what works. These are totals only, and don't identify anyone", "Not personal data once counted"],
          ] },
          "The details marked as required on our forms are needed to build your Blueprint, take payment or meet tax rules. Without them we can't sell you a Blueprint. The rest is optional.",
          "**Please don't write health details, passport numbers or card details in the notes.** If you tell us you need step-free access, we use that only to plan your trip.",
          "If you travel with others, we ask only how many adults there are and the children's ages, not their names. Please don't add other people's details to the notes without their agreement.",
        ] },
        { id: "ai", title: "Automatic planning and AI", body: [
          "Our software builds and checks your Blueprint automatically. When AI is used for the day-by-day plan and entry notes, we send the AI provider your trip, travellers' ages, nationality, travel preferences and the notes you wrote. We don't send your name, email, phone number or payment details.",
          "This doesn't produce decisions with legal or similarly serious effects on you. You choose what to book, and you can ask a person to look at any result.",
        ] },
        { id: "sharing", title: "Who receives your data", body: [
          "We share only what each one needs for its task. Which of these are used depends on your trip and order.",
          { head: ["Who", "What for", "What they get"], rows: [
            ["**Render** (USA), with servers in Frankfurt, Germany, and **Cloudflare**, which Render uses", "Runs the website and stores its data", "Everything stored on the site, and technical data such as your internet address"],
            ["**Stripe**", "Takes payments and makes refunds", "Your email, the amount, an order number, and the card and billing details you type on Stripe's page. If you pay with Pix, also your CPF, and its partner Ebanx handles the payment. See [Stripe's privacy policy](https://stripe.com/privacy)"],
            ["**Anthropic**", "AI for the day-by-day plan and entry notes", "The trip details listed above, without your name or contact details"],
            ["**Duffel** (United Kingdom)", "Flight prices", "Route, dates, cabin, number of adults and children's ages. No names or contact details"],
            ["**Google Maps**", "Journey times", "City names only"],
            ["**Our call centre in South Africa**", "Assisted Booking calls, if you buy them", "Name, phone number, country and trip plan. Not your email, nationality, notes or payments"],
            ["**Invoicing software**", "Issuing invoices", "Name, email, invoice details and what you bought"],
            ["**Xneelo** (South Africa)", "Our email", "Messages between you and us, with your name, email address and what they say about your order"],
            ["**Tax authorities, and the EU's VIES service**", "Duties under tax law", "Invoice and VAT records, or the VAT number to be checked"],
          ] },
          "We may also give data to courts, authorities or advisers when the law requires it or to defend a legal claim. If the business moves to another company, your data may move with it under the same protection, and we'll tell you first.",
          "When you follow a link to an airline, hotel or booking site, that company's own privacy policy applies. Our links can carry your cities, dates and number of travellers so the search is filled in, but not your name or contact details.",
        ] },
        { id: "transfers", title: "Data outside the EU", body: [
          "The website's data is stored in Germany. Some companies above are outside the European Economic Area or may handle data there:",
          { list: [
            "**United States** (Render, Cloudflare, and in some cases Stripe and Anthropic): protected by the EU-US Data Privacy Framework where the company is certified, or by the EU's standard contractual clauses.",
            "**United Kingdom** (Duffel): the European Commission has decided that the UK protects personal data adequately.",
            "**South Africa** (Xneelo and the call centre): there is no such decision for South Africa. Xneelo's data processing terms commit it to follow the GDPR and POPIA. We won't give the call centre access to customers' details until the EU's standard contractual clauses with it are signed.",
          ] },
          `Write to ${mail} if you want to know more about these safeguards or get a copy.`,
        ] },
        { id: "retention", title: "How long we keep it", body: [
          { head: ["Data", "How long"], rows: [
            ["Trips you haven't paid for, with the details you entered and any reminder", "Deleted 72 hours after you made the trip. If a payment is still open or on its way, we wait until it has ended"],
            ["Blueprints you paid for, with the details you entered", "Until you ask us to delete them, so that your link keeps working"],
            ["Your request to get no more reminders", "Until you ask us to remove it. We keep a coded form of your address, not the address itself"],
            ["Phone number and call notes", "Deleted 180 days after your assisted booking is finished"],
            ["Proof of your country, if you started to pay but didn't", "Deleted with the trip, and after 7 days at the latest"],
            ["Proof of your country, if you paid", "Ten full calendar years after the sale, then deleted"],
            ["Payment and invoice records", "At least ten years, because tax law requires it"],
            ["Backup copies", "About 7 days, so deleted data can remain in them for that time"],
          ] },
        ] },
        { id: "rights", title: "Your rights", body: [
          "You can ask us to:",
          { list: [
            "give you a copy of your data, or send it to you or another company in a common format",
            "correct it",
            "delete it. We must still keep payment records, including your name and proof of country, for as long as tax law requires",
            "limit how we use it, or stop using it where we rely on our legitimate interest",
          ] },
          `Write to ${mail} from the email address you ordered with, so we can tell it's you. It's free, and we answer within one month. If a request is complex, the law allows us up to two more months, and we'll tell you if we need them.`,
          "You can also complain to the data protection authority where you live or work. In Portugal that is the [CNPD](https://www.cnpd.pt), Av. D. Carlos I, 134, 1.º, 1200-651 Lisbon, geral@cnpd.pt.",
        ] },
        { id: "south-africa", title: "If you are in South Africa", body: [
          `Where POPIA applies, you have the rights it gives you, including to see, correct or delete your information and to object to its use. Send requests to our Information Officer at ${mail}.`,
          "Your information is stored in Germany and handled in the countries listed above, under law or contracts that protect it.",
          "You can complain to the [Information Regulator](https://inforegulator.org.za), Woodmead North Office Park, 54 Maxwell Drive, Woodmead, Johannesburg, 2191, POPIAComplaints@inforegulator.org.za.",
        ] },
        { id: "australia", title: "If you are in Australia", body: [
          `Where Australia's Privacy Act 1988 applies, you have the rights it gives you, including to see and correct your information. Write to ${mail} if you want to use them or to complain.`,
          "Your information is stored in Germany and handled in the countries listed above, under law or contracts that protect it.",
          "If you aren't happy with our answer, you can complain to the [Office of the Australian Information Commissioner](https://www.oaic.gov.au).",
        ] },
        { id: "brazil", title: "If you are in Brazil", body: [
          `Where Brazil's General Data Protection Law (LGPD) applies, we are the "controller" and you have the rights it gives you. They include to know whether we handle your data, to see, correct, move or delete it, and to know who we share it with. Write to ${mail} to use them.`,
          "Your information is stored in Germany and handled in the countries listed above, under law or contracts that protect it. Brazil and the European Union each recognise that the other protects personal data adequately.",
          "You can complain to Brazil's [National Data Protection Authority (ANPD)](https://www.gov.br/anpd).",
        ] },
        { id: "security", title: "Keeping your data safe", body: [
          "The site uses encrypted connections, staff see only what their role needs, and we log when staff open a customer's details for a call.",
          "**Your trip page opens for anyone who has its link.** It has no password, and it shows your trip and proof of payment, including your name. Share the link only with people you trust. The button \"Share with travel companions\" makes a separate link that shows the plan without your name or payment.",
          "If a data breach puts you at risk, we'll tell you and the authorities as the law requires.",
        ] },
        { id: "children", title: "Children", body: [
          "Only adults can buy from us. We ask for children's ages to price a trip, never their names.",
        ] },
        { id: "changes", title: "Cookies and changes", body: [
          "Cookies are explained in our [Cookie Policy](/cookies).",
          "We'll update this page when what we do changes, and show the new date at the top. If a change matters for an order you've already placed, we'll email you.",
        ] },
      ],
    },
    terms: {
      title: "Terms of Use",
      description: "The terms for using Travelfolio and buying a Trip Blueprint or Assisted Booking, including refunds and your right to cancel.",
      intro: [
        "These terms apply when you use this website or buy a Trip Blueprint or Assisted Booking. They don't take away any right the law gives you as a consumer.",
      ],
      sections: [
        { id: "who", title: "Who we are", body: [
          `Travelfolio is run by **${C.name}**, a private limited company (sociedade por quotas) with its registered office at ${C.address}. Registered at the Commercial Registry Office (Conservatória do Registo Comercial) of ${C.registryOffice}, tax number (NIF) and company number ${C.taxNumber}. Share capital: €${C.shareCapital.toLocaleString("en-GB")}. Email: ${mail}. "We" means this company.`,
        ] },
        { id: "service", title: "What we sell", body: [
          "We sell trip planning, not travel.",
          { list: [
            "**Free Budget Check**: an instant estimate of whether your trip fits your budget.",
            "**Trip Blueprint**: an online plan with options for flights, stays, transport and activities, a day-by-day plan, costs, and links to book.",
            "**Assisted Booking**: a Blueprint, plus a phone call in which an agent guides you while you book. We may not have it on sale at all times. If you can buy it, you'll see it at checkout.",
          ] },
          "We don't sell, organise or combine travel services, and we never take payment for flights, stays, car hire or activities. You book and pay each supplier yourself, in your own name. That contract is between you and the supplier, on the supplier's terms, and the supplier is responsible for the service.",
        ] },
        { id: "buying", title: "Buying from us", body: [
          "You must be at least 18 and give correct details. You can go back and change your order until you pay. The contract starts when your payment is confirmed. You can buy in English or Portuguese.",
          "The price is shown before you pay, in euro, rand, Australian dollars or reais, and includes any VAT. If you pay in reais, your bank or card company may add Brazil's IOF tax, because we're outside Brazil. Stripe handles the payment. Your proof of payment is on your trip page, and you can [ask for your invoice](/invoice).",
          "A Blueprint is usually ready within minutes of payment, on your trip page. We open it once our email confirming your purchase has been sent. If that email can't be sent, your trip page lets you correct your address, and we keep trying. If we can't complete it automatically, we'll contact you to change the trip or refund you. Assisted Booking calls start once the Blueprint is ready.",
        ] },
        { id: "prices", title: "Prices and information in your Blueprint", body: [
          "Each Blueprint says which prices came from a live source and which are estimates. Both can change before you book, and availability isn't guaranteed. Always check the price, dates and conditions on the supplier's site before you pay.",
          "Parts of the Blueprint, such as the day-by-day plan and entry notes, may be written by AI and can contain mistakes. Check facts that matter to you.",
          "**Passport, visa, transit and health rules are guidance only.** You are responsible for confirming them with official sources and for having the right documents and insurance.",
        ] },
        { id: "refunds", title: "When we refund you", body: [
          "We refund the planning fee in full if:",
          { list: [
            "we can't build a realistic itinerary inside the budget and cabin class you gave us, or",
            "the closest option we can offer needs a trade-off, and you decline it.",
          ] },
          "**You decide on a trade-off before you see the full Blueprint.** If the closest option goes over your budget or has a lower cabin class or level of stay than you asked for, your trip page shows you what's different, the prices and approximate flight times, without airline names, names of stays or booking links. If you decline it there, we refund you in full. If you accept it, we open the full Blueprint and no longer refund you because of that trade-off.",
          "These two refunds depend on prices on the day we deliver your Blueprint. Prices can change afterwards, and a later rise isn't by itself a reason for them, also when a price recheck shows it.",
          `You can also write to ${mail} with your booking reference. We refund to the way you paid, within 14 days of agreeing the refund. If something is wrong with your Blueprint, tell us: the law also gives you the right to have a faulty digital service put right, or to a price reduction or refund.`,
          "We can't refund what you paid to airlines, hotels or other suppliers. Ask them directly.",
        ] },
        { id: "cancel", title: "Your right to cancel within 14 days", body: [
          "As a consumer, you can cancel your purchase within 14 days of buying, without giving a reason. We give this right to customers in every country.",
          "Because a Blueprint is delivered online almost at once, we ask at checkout for your agreement to start straight away. If you give it:",
          { list: [
            "**Trip Blueprint**: you lose the right to cancel once your Blueprint has been delivered.",
            "**Assisted Booking**: you lose it once the guided booking is finished. If you cancel after the Blueprint is delivered but before that, we keep the price of the Blueprint on its own and refund the rest.",
          ] },
          "You keep the full 14 days if we didn't get that agreement from you or didn't confirm it to you as the law requires. The refunds in the section above apply in any case.",
          `To cancel, use the [Cancel a purchase](/cancel) page, which is also linked on your trip page while you can cancel. We'll email you a confirmation. Or send a clear message to ${mail} before the 14 days end. You can use this wording, but you don't have to:`,
          `"To ${C.name}, ${C.address}, ${C.email}: I cancel my contract for the following service: [Trip Blueprint or Assisted Booking]. Ordered on: [date]. Booking reference: [TRV-...]. Name: [your name]. Address: [your address]. Date: [today]."`,
          "We'll refund you within 14 days of your message, to the way you paid, at no cost to you.",
        ] },
        { id: "recheck", title: "One free price recheck", body: [
          "Within 48 hours of delivery, you can ask once on your trip page for a free price recheck. We ask our suppliers for the current price of the same flights and hotels, and show it next to the price in your Blueprint. It covers only prices that came from a supplier, not our own estimates, so it isn't offered on every Blueprint. It doesn't change your trip or make a new plan, and it doesn't hold a price for you.",
          "The recheck is an extra. It doesn't replace or limit your right to cancel, the refunds above or your legal rights.",
        ] },
        { id: "change", title: "One free change", body: [
          "Within 48 hours of delivery, you can change your Blueprint once, free of charge, on your trip page: either the level of stay, or the start date by up to 3 days. The cities, trip length, travellers and budget stay the same.",
          "We build a new plan at the prices of that moment, and it replaces the first one. If we can't build it within your budget, or it would fall further short of what you asked for than your current plan, nothing changes and you keep the free change. During the same 48 hours you can go back to your first plan once, with the prices it had then. After a change, you can use the price recheck for the new plan.",
          "If you have already booked part of the trip, check that it still fits before you change the plan. We can't change bookings you made with suppliers.",
          "The free change is an extra. It doesn't start a new delivery, and it doesn't replace or limit your right to cancel, the refunds above or your legal rights.",
        ] },
        { id: "assisted", title: "Assisted Booking calls", body: [
          "Our agents work from a call centre in South Africa. They guide you, but you make every booking and payment yourself. They will never ask for card numbers, security codes, passwords or PINs. If someone does, end the call and tell us.",
          "If we can't reach you, we'll try again. If we can't provide the call, we'll refund the difference between Assisted Booking and the Blueprint.",
        ] },
        { id: "links", title: "Booking links and commission", body: [
          "Some booking links may earn us a commission from the supplier. It doesn't add anything to what you pay. We don't control other companies' websites.",
        ] },
        { id: "use", title: "Using the site and your Blueprint", body: [
          "Your Blueprint is for you and the people travelling with you. You may print it and share it with them, but not resell or publish it. The site, its design and its texts belong to us or our licensors.",
          "The list of cities uses data from [GeoNames](https://www.geonames.org), under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) licence, which we adapted.",
          "Please don't misuse the site, for example by trying to break its security, copying it with automated tools or placing false orders. We may block access or refuse an order when that happens.",
        ] },
        { id: "liability", title: "Our responsibility", body: [
          "We're responsible for providing our planning service with reasonable care. If we break these terms, we're responsible for the losses that were a foreseeable result.",
          "We aren't responsible for what suppliers do, such as cancelled flights or changed prices, or for losses caused by incorrect details you gave us or by events outside our control.",
          "Nothing here limits our responsibility for death or injury, intent or serious negligence, or anything else the law doesn't let us limit, or your legal rights when a digital service is faulty.",
        ] },
        { id: "complaints", title: "Complaints and disputes", body: [
          `Please write to ${mail} first, so we can try to put it right.`,
          ...(C.complaintsBook ? ["You can also complain in Portugal's official [electronic complaints book (Livro de Reclamações)](https://www.livroreclamacoes.pt)."] : []),
          "Consumers can take a dispute to an alternative dispute resolution body. For our address in Cascais, that is the [Lisbon Consumer Dispute Arbitration Centre](https://www.centroarbitragemlisboa.pt), Rua dos Douradores 116, 2.º, 1100-207 Lisbon. You can find others at [consumidor.gov.pt](https://www.consumidor.gov.pt).",
        ] },
        { id: "law", title: "Law and courts", body: [
          "Portuguese law applies. If you're a consumer, you also keep the protection of the mandatory laws of the country you live in, such as the consumer laws of South Africa, Australia or Brazil, and you can go to the courts there.",
          "**In Australia**, the Australian Consumer Law gives consumers guarantees that nothing in these terms excludes or limits. Among other things, we must provide our service with due care and skill, and you may be entitled to a refund if there is a major problem with it.",
          "**In Brazil**, the Consumer Protection Code (Código de Defesa do Consumidor) lets consumers withdraw from an online purchase within 7 days. Nothing in these terms excludes or limits the rights it gives you.",
        ] },
        { id: "changes", title: "Privacy and changes", body: [
          "Our [Privacy Policy](/privacy) and [Cookie Policy](/cookies) explain how we handle your data.",
          "We may update these terms. The version that applied when you bought stays valid for that purchase. If part of these terms turns out not to be valid, the rest still applies.",
        ] },
      ],
    },
    cookies: {
      title: "Cookie Policy",
      description: "Which cookies Travelfolio uses. We have no advertising or tracking cookies.",
      intro: [
        "Cookies are small files that a website stores on your device. **Travelfolio uses no advertising, analytics or tracking cookies**, so we don't show a cookie banner. The few cookies below are needed for something you asked for, or to keep the site safe.",
      ],
      sections: [
        { id: "ours", title: "Cookies we set", body: [
          { head: ["Name", "What it does", "How long it lasts"], rows: [
            ["lang", "Remembers the language you chose. Set only when you use the language switch", "1 year"],
            ["tf_admin", "Keeps our staff signed in to the admin area. Customers never get it", "Until the staff session ends"],
          ] },
        ] },
        { id: "others", title: "Cookies from other companies", body: [
          { head: ["Who", "What it does", "How long it lasts"], rows: [
            ["Cloudflare, which protects our hosting", "May set security cookies such as __cf_bm, to tell people from harmful bots", "About 30 minutes for __cf_bm"],
            ["Stripe, on its own payment page", "Runs the payment and prevents fraud. It sets these on Stripe's site, not on ours", "See [Stripe's cookie policy](https://stripe.com/legal/cookies-policy)"],
          ] },
          "When you follow a link to an airline, hotel or booking site, that site has its own cookies and asks for its own consent. It may record that you came from Travelfolio, so that we can be paid a commission.",
        ] },
        { id: "counting", title: "How we count visits", body: [
          "We count visits, budget checks and the ad or website people came from as daily totals. We do this without cookies, without storing anything on your device and without keeping your internet address. We look up which country it belongs to on our own server, and keep only the total for each market.",
        ] },
        { id: "control", title: "Your choices", body: [
          "You can delete or block cookies in your browser's settings. Travelfolio still works, but it won't remember your language, and a security check may appear more often.",
          "If we ever want to use cookies that aren't strictly needed, we'll ask for your consent first.",
        ] },
        { id: "contact", title: "Questions", body: [
          `Write to ${mail}. Our [Privacy Policy](/privacy) explains how we handle personal data.`,
        ] },
      ],
    },
  },
};
