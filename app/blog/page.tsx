import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";

const articles = [
  {
    category: "Comprendre le DOOH",
    title: "La publicité sur écran, simplement",
    paragraphs: [
      "Le DOOH (Digital Out Of Home) désigne la publicité diffusée sur des écrans installés dans des lieux physiques, comme des commerces ou des espaces de passage.",
      "Pour préparer une campagne, commencez par définir votre objectif et le public que vous souhaitez toucher. Choisissez ensuite les zones et les emplacements en fonction de ce public.",
    ],
  },
  {
    category: "Conseils de campagne",
    title: "Bien choisir ses lieux de diffusion",
    paragraphs: [
      "Réfléchissez aux lieux fréquentés par votre audience et aux zones pertinentes pour votre activité. Le choix des emplacements doit correspondre à l’objectif de votre campagne.",
      "Les disponibilités et les conditions applicables sont à confirmer au moment de préparer la campagne.",
    ],
  },
  {
    category: "Créer son visuel",
    title: "Un message efficace sur un écran",
    paragraphs: [
      "Le temps de lecture est court : privilégiez une idée principale, des mots simples et un contraste suffisant entre le texte et l’arrière-plan.",
      "Évitez de surcharger le visuel. Vérifiez sa lisibilité et consultez les consignes de format communiquées pour votre campagne.",
    ],
  },
  {
    category: "Préparer sa campagne",
    title: "Définir son objectif avant de choisir ses écrans",
    paragraphs: [
      "Avant de préparer une campagne, précisez ce que vous souhaitez faire connaître et à quel public vous souhaitez vous adresser.",
      "Cet objectif vous aidera à réfléchir aux zones pertinentes et à préparer un message simple, adapté à votre communication.",
    ],
  },
];

export default function BlogPage() {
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

      <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 md:py-20">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#DB6E10]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à l’accueil
        </Link>

        <div className="mt-8 flex items-center gap-3 text-[#DB6E10]">
          <BookOpen className="h-6 w-6" />
          <p className="text-sm font-bold uppercase tracking-[0.18em]">
            Le blog SeetuAds
          </p>
        </div>

        <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
          Des idées pour mieux communiquer.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
          Des repères pratiques pour découvrir l’affichage digital et préparer
          une campagne.
        </p>

        <div className="mt-12 space-y-5">
          {articles.map((article) => (
            <article
              key={article.title}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-[#DB6E10]">
                {article.category}
              </p>
              <h2 className="mt-2 text-2xl font-extrabold">
                {article.title}
              </h2>
              <div className="mt-4 space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
                {article.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </article>
          ))}
        </div>

        <div className="mt-10 rounded-3xl bg-[#0F1B2E] p-7 text-white sm:p-9">
          <h2 className="text-2xl font-bold">Vous avez un projet ?</h2>
          <p className="mt-3 leading-7 text-slate-300">
            Contactez l’équipe SeetuAds pour échanger sur votre besoin.
          </p>
          <Link
            href="/#contact"
            className="mt-6 inline-flex rounded-xl bg-[#F5821F] px-5 py-3 font-bold text-[#0F1B2E] hover:bg-[#FF9A45]"
          >
            Nous contacter
          </Link>
        </div>
      </div>
    </main>
  );
}