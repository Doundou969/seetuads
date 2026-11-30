diff --git a/components/home/landing-content.tsx b/components/home/landing-content.tsx
--- a/components/home/landing-content.tsx
+++ b/components/home/landing-content.tsx
@@ -6,6 +6,8 @@
 import {
   ArrowRight,
   BarChart3,
+  BookOpen,
   CheckCircle2,
   Coffee,
+  CircleHelp,
   Dumbbell,
@@ -75,5 +75,44 @@
 const partnerBenefits = [
   "Proposez votre commerce pour rejoindre le réseau SeetuAds.",
   "Accueillez un écran publicitaire dans votre établissement.",
   "Échangez avec l’équipe SeetuAds sur les modalités de partenariat.",
 ];
+
+const blogPosts = [
+  {
+    category: "Comprendre le DOOH",
+    title: "La publicité sur écran, simplement",
+    excerpt:
+      "Le DOOH — affichage digital extérieur — permet de diffuser des créations sur des écrans installés dans des lieux physiques.",
+  },
+  {
+    category: "Conseils de campagne",
+    title: "Bien choisir ses lieux de diffusion",
+    excerpt:
+      "Commencez par définir votre audience, les zones qu’elle fréquente et l’objectif de votre campagne.",
+  },
+  {
+    category: "Créer son visuel",
+    title: "Un message efficace sur un écran",
+    excerpt:
+      "Un message court, lisible et centré sur une idée aide votre création à être comprise en un coup d’œil.",
+  },
+];
+
+const faqItems = [
+  {
+    question: "Qu’est-ce que SeetuAds ?",
+    answer:
+      "SeetuAds met en relation des annonceurs et des commerces de proximité autour de la publicité diffusée sur écran.",
+  },
+  {
+    question: "Comment préparer une campagne ?",
+    answer:
+      "Depuis votre espace, vous pouvez préparer une campagne en choisissant des zones et des écrans, puis en ajoutant votre média.",
+  },
+  {
+    question: "Je suis commerçant : comment proposer mon établissement ?",
+    answer:
+      "Présentez votre commerce via l’inscription. L’équipe SeetuAds pourra ensuite échanger avec vous sur les modalités de partenariat.",
+  },
+];
@@ -101,6 +103,12 @@
             <Link href="/boutiques" className="transition hover:text-white">
               Partenaires
             </Link>
+            <Link href="/blog" className="transition hover:text-white">
+              Blog
+            </Link>
+            <Link href="/faq" className="transition hover:text-white">
+              FAQ
+            </Link>
             <Link href="#contact" className="transition hover:text-white">
               Contact
             </Link>
@@ -130,4 +136,25 @@
           </Link>
         </header>
+
+        <nav
+          aria-label="Navigation principale mobile"
+          className="relative z-10 mx-auto flex max-w-7xl gap-2 overflow-x-auto px-5 pb-3 text-sm md:hidden sm:px-8"
+        >
+          {[
+            { href: "/carte", label: "Le réseau" },
+            { href: "/campagnes", label: "Campagnes" },
+            { href: "/blog", label: "Blog" },
+            { href: "/faq", label: "FAQ" },
+            { href: "#contact", label: "Contact" },
+          ].map((item) => (
+            <Link
+              key={item.href}
+              href={item.href}
+              className="shrink-0 rounded-full border border-white/10 px-3 py-2 text-slate-200 transition hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-[#F5821F]"
+            >
+              {item.label}
+            </Link>
+          ))}
+        </nav>
 
         <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 md:pb-28 md:pt-16 lg:grid-cols-[1.05fr_0.95fr]">
@@ -350,4 +371,96 @@
       </section>
 
+      <section id="blog" className="px-5 py-20 sm:px-8 md:py-24">
+        <div className="mx-auto max-w-7xl">
+          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
+            <div className="max-w-2xl">
+              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#DB6E10]">
+                Le blog SeetuAds
+              </p>
+              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
+                Des repères pour mieux communiquer.
+              </h2>
+              <p className="mt-4 leading-7 text-slate-600">
+                Des conseils pour comprendre l’affichage digital et préparer
+                vos campagnes.
+              </p>
+            </div>
+            <Link
+              href="/blog"
+              className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 font-bold transition hover:border-[#F5821F]"
+            >
+              Tous les articles <ArrowRight className="h-4 w-4" />
+            </Link>
+          </div>
+
+          <div className="mt-10 grid gap-5 md:grid-cols-3">
+            {blogPosts.map((post) => (
+              <article
+                key={post.title}
+                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
+              >
+                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F5821F]/10 text-[#DB6E10]">
+                  <BookOpen className="h-5 w-5" />
+                </div>
+                <p className="mt-5 text-xs font-bold uppercase tracking-wider text-[#DB6E10]">
+                  {post.category}
+                </p>
+                <h3 className="mt-2 text-xl font-bold">{post.title}</h3>
+                <p className="mt-3 text-sm leading-6 text-slate-600">
+                  {post.excerpt}
+                </p>
+              </article>
+            ))}
+          </div>
+        </div>
+      </section>
+
+      <section id="faq" className="bg-white px-5 py-20 sm:px-8 md:py-24">
+        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
+          <div>
+            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5821F]/10 text-[#DB6E10]">
+              <CircleHelp className="h-6 w-6" />
+            </div>
+            <p className="mt-6 text-sm font-bold uppercase tracking-[0.18em] text-[#DB6E10]">
+              FAQ
+            </p>
+            <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">
+              Vos questions, nos réponses.
+            </h2>
+            <p className="mt-4 leading-7 text-slate-600">
+              Les informations essentielles pour découvrir SeetuAds et
+              commencer votre démarche.
+            </p>
+            <Link
+              href="/faq"
+              className="mt-6 inline-flex items-center gap-2 font-bold text-[#0F1B2E] transition hover:text-[#DB6E10]"
+            >
+              Consulter toute la FAQ <ArrowRight className="h-4 w-4" />
+            </Link>
+          </div>
+
+          <div className="space-y-3">
+            {faqItems.map((item) => (
+              <details
+                key={item.question}
+                className="group rounded-2xl border border-slate-200 bg-[#F8F6F1] px-5 py-4 open:bg-white"
+              >
+                <summary className="cursor-pointer list-none font-bold marker:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5821F]">
+                  <span className="flex items-center justify-between gap-4">
+                    {item.question}
+                    <span aria-hidden="true" className="text-[#DB6E10] transition group-open:rotate-45">
+                      +
+                    </span>
+                  </span>
+                </summary>
+                <p className="mt-3 pr-8 text-sm leading-6 text-slate-600">
+                  {item.answer}
+                </p>
+              </details>
+            ))}
+          </div>
+        </div>
+      </section>
+
       <section
         id="contact"
@@ -407,9 +499,17 @@
         <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-sm text-slate-400 sm:flex-row">
           <p>
             © {new Date().getFullYear()} SeetuAds · Dakar, Sénégal
           </p>
-          <Link href="#contact" className="transition hover:text-white">
-            Nous contacter
-          </Link>
+          <div className="flex flex-wrap items-center justify-center gap-5">
+            <Link href="/blog" className="transition hover:text-white">
+              Blog
+            </Link>
+            <Link href="/faq" className="transition hover:text-white">
+              FAQ
+            </Link>
+            <Link href="#contact" className="transition hover:text-white">
+              Nous contacter
+            </Link>
+          </div>
         </div>
       </footer>
*** End Patch

diff --git a/app/blog/page.tsx b/app/blog/page.tsx
new file mode 100644
--- /dev/null
+++ b/app/blog/page.tsx
@@ -0,0 +1,84 @@
+import Link from "next/link";
+import { ArrowLeft, BookOpen } from "lucide-react";
+
+const articles = [
+  {
+    category: "Comprendre le DOOH",
+    title: "La publicité sur écran, simplement",
+    paragraphs: [
+      "Le DOOH (Digital Out Of Home) désigne la publicité diffusée sur des écrans installés dans des lieux physiques. Elle associe un support numérique à un contexte réel : un commerce, un lieu de passage ou un espace de vie.",
+      "Pour préparer une campagne, commencez par clarifier votre objectif et le public que vous souhaitez toucher. Le choix des zones et des emplacements doit découler de cette réflexion, puis votre création doit transmettre une idée facile à comprendre.",
+    ],
+  },
+  {
+    category: "Conseils de campagne",
+    title: "Bien choisir ses lieux de diffusion",
+    paragraphs: [
+      "Un bon choix d’emplacements commence par la connaissance de votre audience. Réfléchissez aux lieux qu’elle fréquente et aux zones qui sont pertinentes pour votre activité.",
+      "Établissez une priorité plutôt que de sélectionner des lieux au hasard : l’objectif de la campagne, sa période et les zones choisies doivent former un ensemble cohérent. Les disponibilités et conditions applicables sont à confirmer au moment de préparer votre campagne.",
+    ],
+  },
+  {
+    category: "Créer son visuel",
+    title: "Un message efficace sur un écran",
+    paragraphs: [
+      "Sur un écran, le temps de lecture est court. Privilégiez une idée principale, des mots simples et un contraste suffisant entre le texte et l’arrière-plan.",
+      "Évitez de surcharger le visuel avec trop d’informations. Vérifiez la lisibilité à distance et assurez-vous que les éléments importants restent visibles. Avant l’envoi, consultez les consignes de format communiquées pour votre campagne.",
+    ],
+  },
+];
+
+export default function BlogPage() {
+  return (
+    <main className="min-h-screen bg-[#F8F6F1] text-[#0F1B2E]">
+      <header className="bg-[#0F1B2E] px-5 py-5 text-white sm:px-8">
+        <div className="mx-auto flex max-w-5xl items-center justify-between">
+          <Link href="/" className="text-2xl font-extrabold tracking-tight">
+            Seetu<span className="text-[#F5821F]">Ads</span>
+          </Link>
+          <Link href="/" className="text-sm text-slate-300 transition hover:text-white">
+            Accueil
+          </Link>
+        </div>
+      </header>
+
+      <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 md:py-20">
+        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#DB6E10]">
+          <ArrowLeft className="h-4 w-4" /> Retour à l’accueil
+        </Link>
+        <div className="mt-8 flex items-center gap-3 text-[#DB6E10]">
+          <BookOpen className="h-6 w-6" />
+          <p className="text-sm font-bold uppercase tracking-[0.18em]">Le blog SeetuAds</p>
+        </div>
+        <h1 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
+          Des idées pour mieux communiquer.
+        </h1>
+        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
+          Des repères pratiques pour découvrir l’affichage digital et préparer une campagne.
+        </p>
+
+        <div className="mt-12 space-y-5">
+          {articles.map((article) => (
+            <article key={article.title} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
+              <p className="text-xs font-bold uppercase tracking-wider text-[#DB6E10]">{article.category}</p>
+              <h2 className="mt-2 text-2xl font-extrabold">{article.title}</h2>
+              <div className="mt-4 space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
+                {article.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
+              </div>
+            </article>
+          ))}
+        </div>
+
+        <div className="mt-10 rounded-3xl bg-[#0F1B2E] p-7 text-white sm:p-9">
+          <h2 className="text-2xl font-bold">Vous avez un projet de campagne ?</h2>
+          <p className="mt-3 max-w-2xl leading-7 text-slate-300">
+            Découvrez les étapes de préparation ou contactez l’équipe SeetuAds pour échanger sur votre besoin.
+          </p>
+          <Link href="/#contact" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#F5821F] px-5 py-3 font-bold text-[#0F1B2E] transition hover:bg-[#FF9A45]">
+            Nous contacter
+          </Link>
+        </div>
+      </div>
+    </main>
+  );
+}

diff --git a/app/faq/page.tsx b/app/faq/page.tsx
new file mode 100644
--- /dev/null
+++ b/app/faq/page.tsx
@@ -0,0 +1,90 @@
+import Link from "next/link";
+import { ArrowLeft, CircleHelp } from "lucide-react";
+
+const faqItems = [
+  {
+    question: "Qu’est-ce que SeetuAds ?",
+    answer:
+      "SeetuAds met en relation des annonceurs et des commerces de proximité autour de la publicité diffusée sur écran.",
+  },
+  {
+    question: "Comment préparer une campagne ?",
+    answer:
+      "Depuis votre espace, vous pouvez préparer une campagne en choisissant des zones et des écrans, puis en ajoutant votre média. Les disponibilités et conditions sont à vérifier au moment de la préparation.",
+  },
+  {
+    question: "Qui peut utiliser SeetuAds ?",
+    answer:
+      "La plateforme s’adresse aux annonceurs qui souhaitent préparer une campagne et aux commerçants qui souhaitent proposer leur établissement comme lieu d’installation d’un écran.",
+  },
+  {
+    question: "Je suis commerçant : comment proposer mon établissement ?",
+    answer:
+      "Présentez votre commerce via l’inscription. L’équipe SeetuAds pourra ensuite échanger avec vous sur les modalités de partenariat.",
+  },
+  {
+    question: "Comment connaître le prix et les modalités de règlement ?",
+    answer:
+      "Les conditions applicables dépendent de votre projet et des emplacements envisagés. Contactez l’équipe SeetuAds pour obtenir les informations correspondant à votre demande avant de confirmer une campagne.",
+  },
+  {
+    question: "Quel format doit avoir mon visuel ?",
+    answer:
+      "Les consignes de format sont à vérifier lors de la préparation de votre campagne. Privilégiez un visuel lisible, un message concis et un bon contraste.",
+  },
+];
+
+export default function FaqPage() {
+  return (
+    <main className="min-h-screen bg-[#F8F6F1] text-[#0F1B2E]">
+      <header className="bg-[#0F1B2E] px-5 py-5 text-white sm:px-8">
+        <div className="mx-auto flex max-w-5xl items-center justify-between">
+          <Link href="/" className="text-2xl font-extrabold tracking-tight">
+            Seetu<span className="text-[#F5821F]">Ads</span>
+          </Link>
+          <Link href="/" className="text-sm text-slate-300 transition hover:text-white">
+            Accueil
+          </Link>
+        </div>
+      </header>
+
+      <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8 md:py-20">
+        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#DB6E10]">
+          <ArrowLeft className="h-4 w-4" /> Retour à l’accueil
+        </Link>
+        <div className="mt-8 flex items-center gap-3 text-[#DB6E10]">
+          <CircleHelp className="h-6 w-6" />
+          <p className="text-sm font-bold uppercase tracking-[0.18em]">Centre d’aide</p>
+        </div>
+        <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
+          Questions fréquentes
+        </h1>
+        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
+          Retrouvez les premières réponses sur SeetuAds, la préparation d’une campagne et le partenariat commerçant.
+        </p>
+
+        <div className="mt-10 space-y-3">
+          {faqItems.map((item) => (
+            <details key={item.question} className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm open:border-[#F5821F]/50 sm:px-6">
+              <summary className="cursor-pointer list-none font-bold marker:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5821F]">
+                <span className="flex items-center justify-between gap-4">
+                  {item.question}
+                  <span aria-hidden="true" className="text-xl text-[#DB6E10] transition group-open:rotate-45">+</span>
+                </span>
+              </summary>
+              <p className="mt-3 pr-8 text-sm leading-7 text-slate-600">{item.answer}</p>
+            </details>
+          ))}
+        </div>
+
+        <div className="mt-10 rounded-3xl bg-[#0F1B2E] p-7 text-white sm:p-9">
+          <h2 className="text-2xl font-bold">Une autre question ?</h2>
+          <p className="mt-3 leading-7 text-slate-300">L’équipe SeetuAds peut vous renseigner sur votre projet de campagne ou de partenariat.</p>
+          <Link href="/#contact" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#F5821F] px-5 py-3 font-bold text-[#0F1B2E] transition hover:bg-[#FF9A45]">
+            Contacter l’équipe
+          </Link>
+        </div>
+      </div>
+    </main>
+  );
+}