/** The company behind Travelfolio, as shown on the public legal pages. Proofs of payment use Admin > Settings instead. */
export const COMPANY = {
  name: "Eezycheck Technologies, Lda",
  address: "Avenida 25 de Abril, no. 901, c/v, 2750-642 Cascais, Portugal",
  addressPt: "Avenida 25 de Abril, n.º 901, c/v, 2750-642 Cascais, Portugal",
  postal: { streetAddress: "Avenida 25 de Abril, n.º 901, c/v", postalCode: "2750-642", addressLocality: "Cascais", addressCountry: "PT" },
  taxNumber: "515479551",
  email: "info@travelfolio.agency", // privacy, cancellations and complaints
  /** Set to true once the company is registered at livroreclamacoes.pt. Shows the link in the footer and the terms. */
  complaintsBook: false as boolean,
} as const;
