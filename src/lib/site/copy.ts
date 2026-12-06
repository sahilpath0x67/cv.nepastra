import type { IconName } from '@/components/ui/Icon';
import type { LocaleId } from '@/lib/i18n/core';

/**
 * Words on the public pages (landing, templates). Server-rendered, so search
 * engines index each language at its own address: / (English), /ne, /hi.
 * The builder's interface strings live in src/lib/i18n instead.
 *
 * Copy rules: say what the product does, with specifics; no claims we can't
 * back (no "ATS score", no hiring promises, no invented numbers).
 */
export interface SiteCopy {
  lang: LocaleId;
  /** BCP 47 tag for the lang attribute. */
  tag: string;
  /** Home page path for this language. */
  home: string;
  meta: { title: string; description: string; templatesTitle: string; templatesDescription: string };
  nav: { label: string; templates: string; how: string; faq: string; signIn: string; cta: string; continue: string; menu: string; theme: string };
  hero: { title: string; lead: string; cta: string; secondary: string; facts: string[]; visualLabel: string };
  /** The floating Review card in the hero: real finding text from the builder. */
  finding: { label: string; title: string; why: string; fix: string };
  how: { kicker: string; title: string; steps: { title: string; body: string }[] };
  templates: { kicker: string; title: string; lead: string; all: string; use: string; oneColumn: string; columns: string; photo: string };
  features: { kicker: string; title: string; items: { icon: IconName; title: string; body: string }[] };
  proof: {
    kicker: string; title: string; lead: string;
    beforeLabel: string; before: string;
    findingLabel: string; findingTitle: string;
    afterLabel: string; after: string; note: string;
  };
  faq: { kicker: string; title: string; items: { q: string; a: string }[] };
  final: { title: string; lead: string; cta: string };
  footer: { tagline: string; product: string; builder: string; templates: string; privacy: string; signIn: string; languages: string; rights: string };
  templatesPage: { title: string; lead: string; groups: Record<'traditional' | 'modern' | 'technical' | 'early' | 'creative', string>; columnsNote: string };
}

const BEFORE = 'Responsible for handling customer complaints and refunds';
const AFTER = 'Resolved about 30 customer complaints a week and processed refunds within two days';

export const en: SiteCopy = {
  lang: 'en',
  tag: 'en',
  home: '/',
  meta: {
    title: 'Free Resume Builder with PDF and Word Export | NepAstra CV',
    description:
      'Make a professional resume or CV for free, no sign-up. 12 printable templates, specific review checks, and AI editing that never invents facts. English, Nepali and Hindi.',
    templatesTitle: 'Resume Templates: 12 Free, Printable A4 Designs',
    templatesDescription:
      'Free resume and CV templates for job portals, email and print: Standard, Modern, Technical, Graduate, Executive and more. Every template prints on A4 exactly as shown.',
  },
  nav: { label: 'Main', templates: 'Templates', how: 'How it works', faq: 'FAQ', signIn: 'Sign in', cta: 'Build my resume', continue: 'Continue my resume', menu: 'Menu', theme: 'Dark theme' },
  hero: {
    title: 'Build a clear, professional resume in one sitting.',
    lead:
      'Type what you did, rough notes are fine. NepAstra CV lays it out on a real A4 page as you go, points out weak bullets and missing details, and exports a PDF or Word file that job portals can read.',
    cta: 'Build my resume',
    secondary: 'Browse templates',
    facts: ['Free, no sign-up', 'English, नेपाली, हिन्दी', 'PDF and Word export'],
    visualLabel: 'Two example resumes made with NepAstra CV, with a Review suggestion beside them',
  },
  finding: {
    label: 'Review',
    title: 'Sales Officer: starts with “Responsible for”',
    why: '“Responsible for” describes what you were assigned, not what you did.',
    fix: 'Lead with the action: “Built”, “Ran”, “Cut”, “Wrote”.',
  },
  how: {
    kicker: 'How it works',
    title: 'From blank page to sent in three steps',
    steps: [
      { title: 'Write it down', body: 'Fill in your experience, education and skills. Rough notes are fine; the page lays itself out as you type.' },
      { title: 'Fix what Review finds', body: 'Checks for weak bullets, missing contact details, date mistakes and page length. Each one says why it matters and how to fix it.' },
      { title: 'Export and apply', body: 'Download a PDF with real, selectable text, a Word file, or plain text to paste into online forms.' },
    ],
  },
  templates: {
    kicker: 'Templates',
    title: '12 templates, each made for a purpose',
    lead: 'One-column layouts for job portals, two-column layouts for email and print. Every template prints on A4 exactly as it looks on screen.',
    all: 'See all 12 templates',
    use: 'Use {name}',
    oneColumn: 'One column',
    columns: 'Two columns',
    photo: 'Photo',
  },
  features: {
    kicker: 'Why NepAstra CV',
    title: 'Help where it matters, nothing you don’t need',
    items: [
      { icon: 'listCheck', title: 'Review that explains itself', body: 'No made-up “ATS score”. Every check says what triggered it, how to fix it, and when it’s fine to dismiss.' },
      { icon: 'pen', title: 'AI that can’t invent facts', body: 'Rewrite bullets or tailor them to a job ad. Numbers and claims that weren’t in your text are flagged, and nothing changes until you approve it.' },
      { icon: 'target', title: 'Match a job ad', body: 'Paste a job ad to see which of its key terms your resume already covers and which are missing.' },
      { icon: 'mail', title: 'Cover letter and LinkedIn', body: 'Draft a cover letter for the job and LinkedIn headlines from the resume you already wrote.' },
      { icon: 'globe', title: 'Nepali and Hindi resumes', body: 'Write your resume in English, Nepali or Hindi, with Devanagari fonts that print cleanly.' },
      { icon: 'cloud', title: 'Private by default', body: 'Your resume stays in your browser. Sign in only if you want it saved to your account.' },
    ],
  },
  proof: {
    kicker: 'Review',
    title: 'Catches what proofreading misses',
    lead: 'Checks run in your browser as you type. Here is a real one.',
    beforeLabel: 'You wrote',
    before: BEFORE,
    findingLabel: 'Review says',
    findingTitle: 'Starts with “Responsible for”',
    afterLabel: 'You rewrite it',
    after: AFTER,
    note: 'With your own numbers. AI rewrites keep to the facts you give them, too.',
  },
  faq: {
    kicker: 'FAQ',
    title: 'Questions people ask',
    items: [
      { q: 'Is NepAstra CV really free?', a: 'Yes. Building, reviewing and exporting your resume as PDF, Word or text is free, with no watermark. The AI tools have a daily limit per person to keep them free for everyone.' },
      { q: 'Do I need an account?', a: 'No. Your resume saves in your browser as you type. Create an account only if you want to keep several resumes and open them on another device.' },
      { q: 'Will my resume pass ATS checks?', a: 'No tool can promise that, and we don’t show a made-up score. What helps: a one-column template, standard section headings, and real text instead of images. Every NepAstra CV export has selectable text, and the template gallery marks the layouts some job portals read out of order.' },
      { q: 'How do I download my resume as a PDF?', a: 'Choose Export, then PDF. Your browser’s print window opens; pick “Save as PDF” as the destination. The text stays selectable, so job portals can read it.' },
      { q: 'Can I make my resume in Nepali or Hindi?', a: 'Yes. Under Design, set the resume language to नेपाली or हिन्दी. Section headings print in that language and AI drafts are written in it. The app itself also works in all three languages.' },
      { q: 'What’s the difference between a resume, a CV and a biodata?', a: 'In Nepal and India the words are often used for the same thing: a one or two page summary of your work, education and skills. A CV can also mean a longer academic record, and a biodata often adds personal details such as date of birth. NepAstra CV works for all three; leave out any section you don’t need.' },
      { q: 'Is my data private?', a: 'Your resume stays in your own browser unless you sign in and save it. Text you send to the AI tools goes to Google’s Gemini API to write the reply and is not stored by NepAstra. The privacy page has the details.' },
    ],
  },
  final: { title: 'Your next application starts here.', lead: 'Free, no sign-up, and your work saves as you type.', cta: 'Build my resume' },
  footer: {
    tagline: 'A free resume and CV builder by NepAstra.',
    product: 'Product',
    builder: 'Resume builder',
    templates: 'Templates',
    privacy: 'Privacy',
    signIn: 'Sign in',
    languages: 'Language',
    rights: '© {year} NepAstra Technology Pvt. Ltd.',
  },
  templatesPage: {
    title: 'Resume templates',
    lead: 'Twelve free A4 templates. Pick one now and switch any time; your content stays the same.',
    groups: { traditional: 'Traditional', modern: 'Modern', technical: 'Technical', early: 'Early career', creative: 'Creative' },
    columnsNote: 'Two-column layouts look good in print and email, but some job portals read them out of order. For portal uploads, a one-column template is the safer choice.',
  },
};

export const ne: SiteCopy = {
  lang: 'ne',
  tag: 'ne-NP',
  home: '/ne',
  meta: {
    title: 'निःशुल्क रिजुमे र CV बनाउने, PDF र Word मा | NepAstra CV',
    description:
      'खाता नबनाई निःशुल्क व्यावसायिक रिजुमे वा CV बनाउनुहोस्। १२ टेम्प्लेट, स्पष्ट सुझाव, र तथ्य नबनाउने AI। नेपाली, अंग्रेजी र हिन्दीमा। PDF र Word मा डाउनलोड।',
    templatesTitle: 'रिजुमे टेम्प्लेट: १२ निःशुल्क A4 डिजाइन',
    templatesDescription: 'जागिर पोर्टल, इमेल र छपाइका लागि निःशुल्क रिजुमे र CV टेम्प्लेट। हरेक टेम्प्लेट देखिएजस्तै A4 मा छापिन्छ।',
  },
  nav: { label: 'मुख्य', templates: 'टेम्प्लेट', how: 'कसरी काम गर्छ', faq: 'प्रश्नहरू', signIn: 'साइन इन', cta: 'रिजुमे बनाउनुहोस्', continue: 'रिजुमे जारी राख्नुहोस्', menu: 'मेनु', theme: 'गाढा थिम' },
  hero: {
    title: 'एकै बसाइमा सफा, व्यावसायिक रिजुमे बनाउनुहोस्।',
    lead:
      'तपाईंले गरेको काम लेख्नुहोस्, कच्चा टिपोट भए पनि हुन्छ। NepAstra CV ले टाइप गर्दै जाँदा त्यसलाई A4 पानामा मिलाउँछ, कमजोर बुँदा र छुटेका विवरण देखाउँछ, अनि जागिर पोर्टलले पढ्न सक्ने PDF वा Word फाइल दिन्छ।',
    cta: 'रिजुमे बनाउनुहोस्',
    secondary: 'टेम्प्लेट हेर्नुहोस्',
    facts: ['निःशुल्क, खाता चाहिँदैन', 'English, नेपाली, हिन्दी', 'PDF र Word'],
    visualLabel: 'NepAstra CV बाट बनेका दुई नमुना रिजुमे र छेउमा समीक्षाको एउटा सुझाव',
  },
  finding: {
    label: 'समीक्षा',
    title: 'बिक्री अधिकृत: “Responsible for” बाट सुरु हुन्छ',
    why: '“Responsible for” ले तपाईंले के गर्नुभयो भन्दैन, के जिम्मा पाउनुभयो भन्छ।',
    fix: 'कामबाट सुरु गर्नुहोस्: “Built”, “Ran”, “Cut”, “Wrote”।',
  },
  how: {
    kicker: 'कसरी काम गर्छ',
    title: 'तीन चरणमा खाली पानादेखि आवेदनसम्म',
    steps: [
      { title: 'लेख्नुहोस्', body: 'अनुभव, शिक्षा र सीप भर्नुहोस्। कच्चा टिपोट भए पनि हुन्छ; टाइप गर्दै जाँदा पाना आफैं मिलिन्छ।' },
      { title: 'समीक्षाले देखाएको सच्याउनुहोस्', body: 'कमजोर बुँदा, छुटेका सम्पर्क विवरण, मितिका गल्ती र पानाको लम्बाइ जाँचिन्छ। हरेक सुझावले किन र कसरी सच्याउने भन्छ।' },
      { title: 'डाउनलोड गरी आवेदन दिनुहोस्', body: 'छान्न मिल्ने वास्तविक टेक्स्टसहितको PDF, Word फाइल, वा अनलाइन फारममा टाँस्न सादा टेक्स्ट लिनुहोस्।' },
    ],
  },
  templates: {
    kicker: 'टेम्प्लेट',
    title: '१२ टेम्प्लेट, हरेक आफ्नै कामका लागि',
    lead: 'जागिर पोर्टलका लागि एक स्तम्भ, इमेल र छपाइका लागि दुई स्तम्भ। हरेक टेम्प्लेट स्क्रिनमा जस्तो देखिन्छ, A4 मा ठ्याक्कै त्यस्तै छापिन्छ।',
    all: 'सबै १२ टेम्प्लेट हेर्नुहोस्',
    use: '{name} प्रयोग गर्नुहोस्',
    oneColumn: 'एक स्तम्भ',
    columns: 'दुई स्तम्भ',
    photo: 'फोटो',
  },
  features: {
    kicker: 'किन NepAstra CV',
    title: 'चाहिने ठाउँमा सहयोग, नचाहिने कुरा केही छैन',
    items: [
      { icon: 'listCheck', title: 'आफैं कारण बताउने समीक्षा', body: 'नक्कली “ATS स्कोर” छैन। हरेक जाँचले के कारणले देखियो, कसरी सच्याउने, र कहिले हटाए पनि हुन्छ भन्छ।' },
      { icon: 'pen', title: 'तथ्य नबनाउने AI', body: 'AI ले बुँदा पुनर्लेखन गर्छ वा जागिर विज्ञापनअनुसार मिलाउँछ। तपाईंको टेक्स्टमा नभएका अङ्क र दाबीमा चिन्ह लाग्छ, र तपाईंले स्वीकृति नदिएसम्म केही बदलिँदैन।' },
      { icon: 'target', title: 'जागिर विज्ञापनसँग मिलान', body: 'जागिर विज्ञापन टाँस्नुहोस् र त्यसका मुख्य शब्दमध्ये कुन तपाईंको रिजुमेमा छन्, कुन छुटेका छन् हेर्नुहोस्।' },
      { icon: 'mail', title: 'कभर लेटर र LinkedIn', body: 'लेखिसकेको रिजुमेबाट जागिरका लागि कभर लेटर र LinkedIn हेडलाइनको मस्यौदा बनाउनुहोस्।' },
      { icon: 'globe', title: 'नेपाली र हिन्दी रिजुमे', body: 'रिजुमे अंग्रेजी, नेपाली वा हिन्दीमा लेख्नुहोस्; देवनागरी फन्ट सफासँग छापिन्छ।' },
      { icon: 'cloud', title: 'सुरुदेखि नै गोप्य', body: 'तपाईंको रिजुमे तपाईंकै ब्राउजरमा रहन्छ। खातामा राख्न चाहनुभयो भने मात्र साइन इन गर्नुहोस्।' },
    ],
  },
  proof: {
    kicker: 'समीक्षा',
    title: 'प्रुफ पढ्दा छुट्ने कुरा समात्छ',
    lead: 'जाँचहरू टाइप गर्दै जाँदा तपाईंकै ब्राउजरमा चल्छन्। यो एउटा वास्तविक उदाहरण हो।',
    beforeLabel: 'तपाईंले लेख्नुभयो',
    before: BEFORE,
    findingLabel: 'समीक्षा भन्छ',
    findingTitle: '“Responsible for” बाट सुरु हुन्छ',
    afterLabel: 'तपाईं फेरि लेख्नुहुन्छ',
    after: AFTER,
    note: 'आफ्नै अङ्कसहित। AI पुनर्लेखनले पनि तपाईंले दिएका तथ्यभन्दा बाहिर जाँदैन।',
  },
  faq: {
    kicker: 'प्रश्नहरू',
    title: 'धेरैले सोध्ने प्रश्न',
    items: [
      { q: 'NepAstra CV साँच्चै निःशुल्क हो?', a: 'हो। रिजुमे बनाउन, जाँच्न र PDF, Word वा टेक्स्टमा डाउनलोड गर्न निःशुल्क छ, वाटरमार्क पनि छैन। सबैका लागि निःशुल्क राख्न AI उपकरणमा प्रतिव्यक्ति दैनिक सीमा छ।' },
      { q: 'खाता बनाउनु पर्छ?', a: 'पर्दैन। टाइप गर्दै जाँदा रिजुमे ब्राउजरमै सेभ हुन्छ। धेरै रिजुमे राख्न वा अर्को उपकरणमा खोल्न चाहनुहुन्छ भने मात्र खाता बनाउनुहोस्।' },
      { q: 'मेरो रिजुमे ATS मा पास हुन्छ?', a: 'कुनै पनि उपकरणले यसको ग्यारेन्टी दिन सक्दैन, र हामी नक्कली स्कोर देखाउँदैनौं। सहयोग गर्ने कुरा: एक स्तम्भको टेम्प्लेट, सामान्य खण्ड शीर्षक, र तस्बिरको सट्टा वास्तविक टेक्स्ट। NepAstra CV का सबै डाउनलोडमा छान्न मिल्ने टेक्स्ट हुन्छ, र केही पोर्टलले क्रम बिगारेर पढ्न सक्ने लेआउट टेम्प्लेट ग्यालरीमा चिन्ह लगाइएका छन्।' },
      { q: 'रिजुमे PDF मा कसरी डाउनलोड गर्ने?', a: '“डाउनलोड” थिचेर PDF छान्नुहोस्। ब्राउजरको प्रिन्ट झ्याल खुल्छ; गन्तव्यमा “Save as PDF” छान्नुहोस्। टेक्स्ट छान्न मिल्ने रहन्छ, त्यसैले जागिर पोर्टलले पढ्न सक्छन्।' },
      { q: 'नेपाली वा हिन्दीमा रिजुमे बनाउन मिल्छ?', a: 'मिल्छ। “डिजाइन” मा रिजुमेको भाषा नेपाली वा हिन्दी राख्नुहोस्। खण्डका शीर्षक त्यही भाषामा छापिन्छन्, र AI मस्यौदा पनि त्यही भाषामा लेखिन्छ। एप आफैं पनि तीनै भाषामा चल्छ।' },
      { q: 'रिजुमे, CV र बायोडाटामा के फरक छ?', a: 'नेपाल र भारतमा यी शब्द प्रायः एउटै कुराका लागि प्रयोग हुन्छन्: तपाईंको काम, शिक्षा र सीपको एक वा दुई पानाको सारांश। CV ले लामो शैक्षिक विवरण पनि जनाउन सक्छ, र बायोडाटामा प्रायः जन्ममिति जस्ता व्यक्तिगत विवरण थपिन्छन्। NepAstra CV तीनैका लागि काम गर्छ; नचाहिने खण्ड खाली छोड्नुहोस्।' },
      { q: 'मेरो डाटा सुरक्षित छ?', a: 'साइन इन गरेर सेभ नगरेसम्म तपाईंको रिजुमे तपाईंकै ब्राउजरमा रहन्छ। AI उपकरणमा पठाइएको टेक्स्ट जवाफ लेख्न Google को Gemini API मा जान्छ, NepAstra ले त्यसलाई राख्दैन। विस्तृत जानकारी गोपनीयता पानामा छ।' },
    ],
  },
  final: { title: 'तपाईंको अर्को आवेदन यहीँबाट सुरु हुन्छ।', lead: 'निःशुल्क, खाता चाहिँदैन, र टाइप गर्दै जाँदा काम सेभ हुन्छ।', cta: 'रिजुमे बनाउनुहोस्' },
  footer: {
    tagline: 'NepAstra को निःशुल्क रिजुमे र CV बनाउने उपकरण।',
    product: 'उत्पादन',
    builder: 'रिजुमे बिल्डर',
    templates: 'टेम्प्लेट',
    privacy: 'गोपनीयता',
    signIn: 'साइन इन',
    languages: 'भाषा',
    rights: '© {year} NepAstra Technology Pvt. Ltd.',
  },
  templatesPage: {
    title: 'रिजुमे टेम्प्लेट',
    lead: 'बाह्र निःशुल्क A4 टेम्प्लेट। अहिले एउटा छान्नुहोस्, जुनसुकै बेला बदल्नुहोस्; तपाईंको लेखाइ उस्तै रहन्छ।',
    groups: { traditional: 'परम्परागत', modern: 'आधुनिक', technical: 'प्राविधिक', early: 'सुरुवाती करियर', creative: 'सिर्जनात्मक' },
    columnsNote: 'दुई स्तम्भका लेआउट छपाइ र इमेलमा राम्रा देखिन्छन्, तर केही जागिर पोर्टलले तिनलाई क्रम बिगारेर पढ्छन्। पोर्टलमा अपलोड गर्न एक स्तम्भको टेम्प्लेट सुरक्षित रोजाइ हो।',
  },
};

export const hi: SiteCopy = {
  lang: 'hi',
  tag: 'hi-IN',
  home: '/hi',
  meta: {
    title: 'मुफ़्त रिज़्यूमे और CV बिल्डर, PDF और Word में | NepAstra CV',
    description:
      'बिना साइन-अप मुफ़्त में प्रोफ़ेशनल रिज़्यूमे या CV बनाएँ। 12 टेम्पलेट, साफ़ सुझाव, और ऐसा AI जो तथ्य नहीं गढ़ता। हिन्दी, अंग्रेज़ी और नेपाली में। PDF और Word में डाउनलोड।',
    templatesTitle: 'रिज़्यूमे टेम्पलेट: 12 मुफ़्त A4 डिज़ाइन',
    templatesDescription: 'जॉब पोर्टल, ईमेल और प्रिंट के लिए मुफ़्त रिज़्यूमे और CV टेम्पलेट। हर टेम्पलेट A4 पर वैसा ही छपता है जैसा दिखता है।',
  },
  nav: { label: 'मुख्य', templates: 'टेम्पलेट', how: 'कैसे काम करता है', faq: 'सवाल-जवाब', signIn: 'साइन इन', cta: 'रिज़्यूमे बनाएँ', continue: 'रिज़्यूमे जारी रखें', menu: 'मेनू', theme: 'गहरी थीम' },
  hero: {
    title: 'एक ही बार में साफ़-सुथरा, प्रोफ़ेशनल रिज़्यूमे बनाएँ।',
    lead:
      'आपने जो काम किया, वह लिखें, कच्चे नोट्स भी चलेंगे। NepAstra CV टाइप करते ही उसे A4 पेज पर सजाता है, कमज़ोर बुलेट और छूटी जानकारी बताता है, और ऐसी PDF या Word फ़ाइल देता है जिसे जॉब पोर्टल पढ़ सकें।',
    cta: 'रिज़्यूमे बनाएँ',
    secondary: 'टेम्पलेट देखें',
    facts: ['मुफ़्त, साइन-अप ज़रूरी नहीं', 'English, नेपाली, हिन्दी', 'PDF और Word'],
    visualLabel: 'NepAstra CV से बने दो नमूना रिज़्यूमे और बगल में रिव्यू का एक सुझाव',
  },
  finding: {
    label: 'रिव्यू',
    title: 'सेल्स ऑफ़िसर: “Responsible for” से शुरू होता है',
    why: '“Responsible for” बताता है कि आपको क्या सौंपा गया, यह नहीं कि आपने क्या किया।',
    fix: 'काम से शुरू करें: “Built”, “Ran”, “Cut”, “Wrote”।',
  },
  how: {
    kicker: 'कैसे काम करता है',
    title: 'तीन कदम में खाली पेज से आवेदन तक',
    steps: [
      { title: 'लिखें', body: 'अनुभव, शिक्षा और कौशल भरें। कच्चे नोट्स भी चलेंगे; टाइप करते ही पेज अपने आप सज जाता है।' },
      { title: 'रिव्यू के सुझाव ठीक करें', body: 'कमज़ोर बुलेट, छूटी संपर्क जानकारी, तारीख़ की ग़लतियाँ और पेज की लंबाई जाँची जाती है। हर सुझाव बताता है क्यों और कैसे ठीक करें।' },
      { title: 'डाउनलोड करें और आवेदन भेजें', body: 'चुने जा सकने वाले असली टेक्स्ट वाली PDF, Word फ़ाइल, या ऑनलाइन फ़ॉर्म में चिपकाने के लिए सादा टेक्स्ट लें।' },
    ],
  },
  templates: {
    kicker: 'टेम्पलेट',
    title: '12 टेम्पलेट, हर एक किसी ख़ास काम के लिए',
    lead: 'जॉब पोर्टल के लिए एक कॉलम, ईमेल और प्रिंट के लिए दो कॉलम। हर टेम्पलेट A4 पर ठीक वैसा ही छपता है जैसा स्क्रीन पर दिखता है।',
    all: 'सभी 12 टेम्पलेट देखें',
    use: '{name} इस्तेमाल करें',
    oneColumn: 'एक कॉलम',
    columns: 'दो कॉलम',
    photo: 'फ़ोटो',
  },
  features: {
    kicker: 'NepAstra CV क्यों',
    title: 'जहाँ ज़रूरत है वहाँ मदद, फ़ालतू कुछ नहीं',
    items: [
      { icon: 'listCheck', title: 'ख़ुद कारण बताने वाला रिव्यू', body: 'कोई नकली “ATS स्कोर” नहीं। हर जाँच बताती है कि वह क्यों दिखी, कैसे ठीक करें, और कब उसे हटाना ठीक है।' },
      { icon: 'pen', title: 'तथ्य न गढ़ने वाला AI', body: 'AI से बुलेट दोबारा लिखवाएँ या जॉब विज्ञापन के हिसाब से ढालें। आपके टेक्स्ट में न रहे आँकड़े और दावे चिह्नित होते हैं, और आपकी मंज़ूरी तक कुछ नहीं बदलता।' },
      { icon: 'target', title: 'जॉब विज्ञापन से मिलान', body: 'जॉब विज्ञापन चिपकाएँ और देखें कि उसके मुख्य शब्दों में से कौन से आपके रिज़्यूमे में हैं और कौन से छूटे हैं।' },
      { icon: 'mail', title: 'कवर लेटर और LinkedIn', body: 'अपने लिखे रिज़्यूमे से नौकरी के लिए कवर लेटर और LinkedIn हेडलाइन का ड्राफ़्ट बनाएँ।' },
      { icon: 'globe', title: 'हिन्दी और नेपाली रिज़्यूमे', body: 'रिज़्यूमे अंग्रेज़ी, हिन्दी या नेपाली में लिखें; देवनागरी फ़ॉन्ट साफ़ छपते हैं।' },
      { icon: 'cloud', title: 'शुरू से ही निजी', body: 'आपका रिज़्यूमे आपके ही ब्राउज़र में रहता है। खाते में सहेजना हो तभी साइन इन करें।' },
    ],
  },
  proof: {
    kicker: 'रिव्यू',
    title: 'वह पकड़ता है जो प्रूफ़रीडिंग में छूट जाता है',
    lead: 'जाँचें टाइप करते समय आपके ही ब्राउज़र में चलती हैं। यह एक असली उदाहरण है।',
    beforeLabel: 'आपने लिखा',
    before: BEFORE,
    findingLabel: 'रिव्यू कहता है',
    findingTitle: '“Responsible for” से शुरू होता है',
    afterLabel: 'आप दोबारा लिखते हैं',
    after: AFTER,
    note: 'अपने आँकड़ों के साथ। AI भी आपके दिए तथ्यों से बाहर नहीं जाता।',
  },
  faq: {
    kicker: 'सवाल-जवाब',
    title: 'लोग अक्सर पूछते हैं',
    items: [
      { q: 'क्या NepAstra CV सच में मुफ़्त है?', a: 'हाँ। रिज़्यूमे बनाना, जाँचना और PDF, Word या टेक्स्ट में डाउनलोड करना मुफ़्त है, कोई वॉटरमार्क नहीं। सबके लिए मुफ़्त रखने के लिए AI टूल्स पर हर व्यक्ति की रोज़ की सीमा है।' },
      { q: 'क्या खाता बनाना ज़रूरी है?', a: 'नहीं। टाइप करते ही आपका रिज़्यूमे ब्राउज़र में सेव होता है। कई रिज़्यूमे रखने या दूसरे डिवाइस पर खोलने के लिए ही खाता बनाएँ।' },
      { q: 'क्या मेरा रिज़्यूमे ATS में पास होगा?', a: 'कोई भी टूल इसकी गारंटी नहीं दे सकता, और हम नकली स्कोर नहीं दिखाते। जो मदद करता है: एक कॉलम वाला टेम्पलेट, सामान्य सेक्शन शीर्षक, और इमेज की जगह असली टेक्स्ट। NepAstra CV के हर डाउनलोड में चुना जा सकने वाला टेक्स्ट होता है, और टेम्पलेट गैलरी उन लेआउट को चिह्नित करती है जिन्हें कुछ पोर्टल ग़लत क्रम में पढ़ते हैं।' },
      { q: 'रिज़्यूमे PDF में कैसे डाउनलोड करें?', a: '“डाउनलोड” दबाकर PDF चुनें। ब्राउज़र की प्रिंट विंडो खुलती है; डेस्टिनेशन में “Save as PDF” चुनें। टेक्स्ट चुना जा सकने वाला रहता है, इसलिए जॉब पोर्टल उसे पढ़ सकते हैं।' },
      { q: 'क्या हिन्दी या नेपाली में रिज़्यूमे बना सकते हैं?', a: 'हाँ। “डिज़ाइन” में रिज़्यूमे की भाषा हिन्दी या नेपाली चुनें। सेक्शन शीर्षक उसी भाषा में छपते हैं और AI ड्राफ़्ट भी उसी भाषा में लिखे जाते हैं। ऐप ख़ुद भी तीनों भाषाओं में चलता है।' },
      { q: 'रिज़्यूमे, CV और बायोडाटा में क्या फ़र्क है?', a: 'भारत और नेपाल में ये शब्द अक्सर एक ही चीज़ के लिए इस्तेमाल होते हैं: आपके काम, शिक्षा और कौशल का एक या दो पेज का सारांश। CV लंबा अकादमिक ब्योरा भी हो सकता है, और बायोडाटा में अक्सर जन्मतिथि जैसी निजी जानकारी जुड़ती है। NepAstra CV तीनों के लिए काम करता है; जो सेक्शन न चाहिए उसे खाली छोड़ दें।' },
      { q: 'क्या मेरा डेटा निजी है?', a: 'जब तक आप साइन इन करके सेव न करें, आपका रिज़्यूमे आपके ही ब्राउज़र में रहता है। AI टूल्स को भेजा गया टेक्स्ट जवाब लिखने के लिए Google के Gemini API पर जाता है और NepAstra उसे नहीं रखता। ज़्यादा जानकारी प्राइवेसी पेज पर है।' },
    ],
  },
  final: { title: 'आपका अगला आवेदन यहीं से शुरू होता है।', lead: 'मुफ़्त, साइन-अप ज़रूरी नहीं, और टाइप करते ही काम सेव होता है।', cta: 'रिज़्यूमे बनाएँ' },
  footer: {
    tagline: 'NepAstra का मुफ़्त रिज़्यूमे और CV बिल्डर।',
    product: 'प्रोडक्ट',
    builder: 'रिज़्यूमे बिल्डर',
    templates: 'टेम्पलेट',
    privacy: 'प्राइवेसी',
    signIn: 'साइन इन',
    languages: 'भाषा',
    rights: '© {year} NepAstra Technology Pvt. Ltd.',
  },
  templatesPage: {
    title: 'रिज़्यूमे टेम्पलेट',
    lead: 'बारह मुफ़्त A4 टेम्पलेट। अभी एक चुनें, कभी भी बदलें; आपका लिखा वैसा ही रहता है।',
    groups: { traditional: 'पारंपरिक', modern: 'आधुनिक', technical: 'तकनीकी', early: 'करियर की शुरुआत', creative: 'रचनात्मक' },
    columnsNote: 'दो कॉलम वाले लेआउट प्रिंट और ईमेल में अच्छे लगते हैं, पर कुछ जॉब पोर्टल उन्हें ग़लत क्रम में पढ़ते हैं। पोर्टल पर अपलोड के लिए एक कॉलम वाला टेम्पलेट ज़्यादा सुरक्षित है।',
  },
};

export const SITE_COPY: Record<LocaleId, SiteCopy> = { en, ne, hi };
