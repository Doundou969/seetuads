import Link from "next/link";
import { ArrowLeft, CircleHelp } from "lucide-react";

const faqItems = [
  {
    question: "Qu’est-ce que SeetuAds ?",
    answer:
      "SeetuAds met en relation des annonceurs et des commerces de proximité autour de la publicité diffusée sur écran.",
  },
  {
    question: "Comment préparer une campagne ?",
    answer:
      "Vous pouvez préparer une campagne en choisissant des zones et des écrans, puis en ajoutant votre média. Les disponibilités et conditions applicables sont à vérifier pendant la préparation.",
  },
  {
    question: "Qui peut utiliser SeetuAds ?",
    answer:
      "La plateforme s’adresse aux annonceurs qui souhaitent préparer une campagne et aux commerçants qui souhaitent proposer leur établissement comme lieu d’installation d’un écran.",
  },
  {
    question: "Comment proposer mon commerce ?",
    answer:
      "Présentez votre commerce via l’inscription. L’équipe SeetuAds pourra ensuite échanger avec vous sur les modalités de partenariat.",
  },
  {
    question: "Comment connaître le prix et les modalités de règlement ?",
    answer:
      "Les conditions dépendent de votre projet et des emplacements envisagés. Contactez l’équipe SeetuAds pour obtenir les informations correspondant à votre demande.",
  },
  {
    question: "Quel format doit avoir mon visuel ?",
    answer:
      "Consultez les consignes de format communiquées pendant la préparation de votre campagne. Privilégiez un visuel lisible, un message concis et un bon contraste.",
  },
];

export default function FaqPage() {
  return (
    <main className="min-h-screen bg-[#F8F6F1] text-[#0F1B2E]">
      <header className="bg-[#0F1B2E] px-5 py-5 text-white sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/" className="text-2xl font-extrabold tracking-tight">
            Seetu<span className="text-[#F5821F]">Ads</span>
          </Link>
          <Link href="/" className="text-sm text-slate-300 hover:text-white">
            Accueil
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8 md:py-20">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#DB6E10]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à l’accueil
        </Link>

        <div className="mt-8 flex items-center gap-3 text-[#DB6E10]">
          <CircleHelp className="h-6 w-6" />
          <p className="text-sm font-bold uppercase tracking-[0.18em]">
            Centre d’aide
          </p>
        </div>

        <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
          Questions fréquentes
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
          Retrouvez les premières réponses sur SeetuAds, les campagnes et le
          partenariat commerçant.
        </p>

        <div className="mt-10 space-y-3">
          {faqItems.map((item) => (
            <details
              key={item.question}
              className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm open:border-[#F5821F]/50 sm:px-6"
            >
              <summary className="cursor-pointer list-none font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5821F]">
                <span className="flex items-center justify-between gap-4">
                  {item.question}
                  <span
                    aria-hidden="true"
                    className="text-xl text-[#DB6E10] transition group-open:rotate-45"
                  >
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-3 pr-8 text-sm leading-7 text-slate-600">
                {item.answer}
              </p>
            </details>
          ))}
        </div>

        <div className="mt-10 rounded-3xl bg-[#0F1B2E] p-7 text-white sm:p-9">
          <h2 className="text-2xl font-bold">Une autre question ?</h2>
          <p className="mt-3 leading-7 text-slate-300">
            Contactez l’équipe SeetuAds pour échanger sur votre projet.
          </p>
          <Link
            href="/#contact"
            className="mt-6 inline-flex rounded-xl bg-[#F5821F] px-5 py-3 font-bold text-[#0F1B2E] hover:bg-[#FF9A45]"
          >
            Contacter l’équipe
          </Link>
        </div>
      </div>
    </main>
  );
}