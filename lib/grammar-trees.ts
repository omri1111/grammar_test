export interface GrammarTreeNode {
  id: string;
  label: string;
  nativeLabel?: string;
  children?: GrammarTreeNode[];
}

function genderNumberLeaves(prefix: string, includeNeuter = false): GrammarTreeNode[] {
  const base: GrammarTreeNode[] = [
    { id: `${prefix}_masc_sg`, label: 'Masculine Singular' },
    { id: `${prefix}_fem_sg`, label: 'Feminine Singular' },
  ];
  if (includeNeuter) {
    base.push({ id: `${prefix}_neut_sg`, label: 'Neuter Singular' });
  }
  base.push(
    { id: `${prefix}_masc_pl`, label: 'Masculine Plural' },
    { id: `${prefix}_fem_pl`, label: 'Feminine Plural' }
  );
  return base;
}

function caseGenderLeaves(prefix: string, includeAnimacy = false): GrammarTreeNode[] {
  if (includeAnimacy) {
    return [
      { id: `${prefix}_masc_inan`, label: 'Masculine (Inanimate)' },
      { id: `${prefix}_masc_anim`, label: 'Masculine (Animate)' },
      { id: `${prefix}_fem`, label: 'Feminine' },
      { id: `${prefix}_neut`, label: 'Neuter' },
      { id: `${prefix}_pl_inan`, label: 'Plural (Inanimate)' },
      { id: `${prefix}_pl_anim`, label: 'Plural (Animate)' },
    ];
  }
  return [
    { id: `${prefix}_masc`, label: 'Masculine' },
    { id: `${prefix}_fem`, label: 'Feminine' },
    { id: `${prefix}_neut`, label: 'Neuter' },
    { id: `${prefix}_pl`, label: 'Plural' },
  ];
}

function hebrewBinyanNode(
  id: string,
  label: string,
  nativeLabel: string,
  includeImperative = true
): GrammarTreeNode {
  const children: GrammarTreeNode[] = [
    {
      id: `${id}_present`,
      label: 'Present Tense',
      nativeLabel: 'הווה',
      children: genderNumberLeaves(`${id}_pres`),
    },
    {
      id: `${id}_past`,
      label: 'Past Tense',
      nativeLabel: 'עבר',
      children: [
        { id: `${id}_past_1sg`, label: '1st Person Singular (אני)' },
        { id: `${id}_past_2msg`, label: '2nd Person Masc. Singular (אתה)' },
        { id: `${id}_past_2fsg`, label: '2nd Person Fem. Singular (את)' },
        { id: `${id}_past_3msg`, label: '3rd Person Masc. Singular (הוא)' },
        { id: `${id}_past_3fsg`, label: '3rd Person Fem. Singular (היא)' },
        { id: `${id}_past_1pl`, label: '1st Person Plural (אנחנו)' },
        { id: `${id}_past_2pl`, label: '2nd Person Plural (אתם / אתן)' },
        { id: `${id}_past_3pl`, label: '3rd Person Plural (הם / הן)' },
      ],
    },
    {
      id: `${id}_future`,
      label: 'Future Tense',
      nativeLabel: 'עתיד',
      children: [
        { id: `${id}_fut_1sg`, label: '1st Person Singular (אני)' },
        { id: `${id}_fut_2msg`, label: '2nd Person Masc. Singular (אתה)' },
        { id: `${id}_fut_2fsg`, label: '2nd Person Fem. Singular (את)' },
        { id: `${id}_fut_3msg`, label: '3rd Person Masc. Singular (הוא)' },
        { id: `${id}_fut_3fsg`, label: '3rd Person Fem. Singular (היא)' },
        { id: `${id}_fut_1pl`, label: '1st Person Plural (אנחנו)' },
        { id: `${id}_fut_2pl`, label: '2nd Person Plural (אתם / אתן)' },
        { id: `${id}_fut_3pl`, label: '3rd Person Plural (הם / הן)' },
      ],
    },
    { id: `${id}_inf`, label: 'Infinitive', nativeLabel: 'שם פועל' },
  ];

  if (includeImperative) {
    children.push({
      id: `${id}_imp`,
      label: 'Imperative',
      nativeLabel: 'ציווי',
      children: [
        { id: `${id}_imp_msg`, label: 'Masculine Singular' },
        { id: `${id}_imp_fsg`, label: 'Feminine Singular' },
        { id: `${id}_imp_pl`, label: 'Plural' },
      ],
    });
  }

  return { id, label, nativeLabel, children };
}

const HEBREW_TREE: GrammarTreeNode[] = [
  {
    id: 'he_binyanim',
    label: 'Verbs — Binyanim & Tenses',
    nativeLabel: 'פעלים ובניינים',
    children: [
      hebrewBinyanNode('he_paal', "Binyan Pa'al", 'פָּעַל'),
      hebrewBinyanNode('he_piel', "Binyan Pi'el", 'פִּעֵל'),
      hebrewBinyanNode('he_hifil', "Binyan Hif'il", 'הִפְעִיל'),
      hebrewBinyanNode('he_hitpael', "Binyan Hitpa'el", 'הִתְפַּעֵל'),
      hebrewBinyanNode('he_nifal', "Binyan Nif'al", 'נִפְעַל'),
      {
        id: 'he_passive',
        label: 'Passive Binyanim',
        nativeLabel: 'פֻּעַל / הֻפְעַל',
        children: [
          hebrewBinyanNode('he_pual', "Binyan Pu'al", 'פֻּעַל', false),
          hebrewBinyanNode('he_hufal', "Binyan Huf'al", 'הֻפְעַל', false),
        ],
      },
    ],
  },
  {
    id: 'he_nouns',
    label: 'Nouns, Plurals & Construct State',
    nativeLabel: 'שמות עצם וסמיכות',
    children: [
      { id: 'he_noun_mpl', label: 'Masculine Plural (-ים)' },
      { id: 'he_noun_fpl', label: 'Feminine Plural (-ות)' },
      { id: 'he_noun_dual', label: 'Dual Form (-יים)' },
      {
        id: 'he_smichut',
        label: 'Construct State (Smichut)',
        nativeLabel: 'סמיכות',
        children: [
          { id: 'he_smichut_msg', label: 'Masculine Singular Construct' },
          { id: 'he_smichut_fsg', label: 'Feminine Singular (-ה → -ת)' },
          { id: 'he_smichut_mpl', label: 'Masculine Plural (-ים → -י)' },
          { id: 'he_smichut_def', label: 'Definite Construct (ה- on 2nd noun)' },
        ],
      },
    ],
  },
  {
    id: 'he_adjectives',
    label: 'Adjectives & Agreement',
    nativeLabel: 'שמות תואר והתאמה',
    children: [
      ...genderNumberLeaves('he_adj'),
      { id: 'he_adj_def', label: 'Definite Agreement (ה... ה...)' },
    ],
  },
  {
    id: 'he_prepositions',
    label: 'Prepositions & Pronominal Suffixes',
    nativeLabel: 'מילות יחס ונטיות',
    children: [
      { id: 'he_prep_prefixes', label: 'Inseparable Prefixes (ב-, ל-, כ-, מ-)' },
      { id: 'he_prep_et', label: 'Direct Object את & Conjugation (אותי / אותו)' },
      { id: 'he_prep_shel', label: 'Possessive של (שלי / שלך / שלו)' },
      { id: 'he_prep_le', label: 'Conjugated ל- (לי / לך / לו / לה)' },
      { id: 'he_prep_spatial', label: 'על / עם / אצל / בין with Suffixes' },
    ],
  },
  {
    id: 'he_syntax',
    label: 'Numbers & Essential Syntax',
    nativeLabel: 'מספרים ותחביר',
    children: [
      { id: 'he_num_masc', label: 'Numbers — Masculine Nouns' },
      { id: 'he_num_fem', label: 'Numbers — Feminine Nouns' },
      { id: 'he_yesh_ein', label: 'Existence & Possession (יש / אין / היה / יהיה)' },
      { id: 'he_relative', label: 'Relative Clauses (ש- / אשר)' },
    ],
  },
];

const RUSSIAN_TREE: GrammarTreeNode[] = [
  {
    id: 'ru_cases',
    label: 'Noun & Adjective Cases',
    nativeLabel: 'Падежи',
    children: [
      {
        id: 'ru_nom',
        label: 'Nominative Case',
        nativeLabel: 'Именительный',
        children: caseGenderLeaves('ru_nom'),
      },
      {
        id: 'ru_gen',
        label: 'Genitive Case',
        nativeLabel: 'Родительный',
        children: caseGenderLeaves('ru_gen'),
      },
      {
        id: 'ru_dat',
        label: 'Dative Case',
        nativeLabel: 'Дательный',
        children: caseGenderLeaves('ru_dat'),
      },
      {
        id: 'ru_acc',
        label: 'Accusative Case',
        nativeLabel: 'Винительный',
        children: caseGenderLeaves('ru_acc', true),
      },
      {
        id: 'ru_ins',
        label: 'Instrumental Case',
        nativeLabel: 'Творительный',
        children: caseGenderLeaves('ru_ins'),
      },
      {
        id: 'ru_prep',
        label: 'Prepositional Case',
        nativeLabel: 'Предложный',
        children: caseGenderLeaves('ru_prep'),
      },
    ],
  },
  {
    id: 'ru_verbs',
    label: 'Verbs — Tenses & Aspect',
    nativeLabel: 'Глаголы',
    children: [
      {
        id: 'ru_pres',
        label: 'Present Tense',
        nativeLabel: 'Настоящее время',
        children: [
          { id: 'ru_pres_conj1', label: '1st Conjugation (-ать / -ять)' },
          { id: 'ru_pres_conj2', label: '2nd Conjugation (-ить)' },
          { id: 'ru_pres_refl', label: 'Reflexive Verbs (-ся / -сь)' },
        ],
      },
      {
        id: 'ru_past',
        label: 'Past Tense',
        nativeLabel: 'Прошедшее время',
        children: [
          { id: 'ru_past_masc', label: 'Masculine (-л)' },
          { id: 'ru_past_fem', label: 'Feminine (-ла)' },
          { id: 'ru_past_neut', label: 'Neuter (-ло)' },
          { id: 'ru_past_pl', label: 'Plural (-ли)' },
        ],
      },
      {
        id: 'ru_fut',
        label: 'Future Tense',
        nativeLabel: 'Будущее время',
        children: [
          { id: 'ru_fut_impf', label: 'Imperfective Compound (быть + inf.)' },
          { id: 'ru_fut_perf', label: 'Perfective Simple Future' },
        ],
      },
      {
        id: 'ru_aspect',
        label: 'Verbal Aspect',
        nativeLabel: 'Вид глагола',
        children: [
          { id: 'ru_aspect_impf', label: 'Imperfective (Ongoing / Repeated)' },
          { id: 'ru_aspect_perf', label: 'Perfective (Completed Result)' },
        ],
      },
      {
        id: 'ru_motion',
        label: 'Verbs of Motion',
        nativeLabel: 'Глаголы движения',
        children: [
          { id: 'ru_motion_uni', label: 'Unidirectional (идти / ехать)' },
          { id: 'ru_motion_multi', label: 'Multidirectional (ходить / ездить)' },
          { id: 'ru_motion_pref', label: 'Prefixed Motion Verbs (при-, у-, вы-)' },
        ],
      },
    ],
  },
  {
    id: 'ru_pronouns',
    label: 'Pronouns & Modifiers',
    nativeLabel: 'Местоимения',
    children: [
      { id: 'ru_pron_personal', label: 'Personal Pronouns Across Cases' },
      {
        id: 'ru_pron_poss',
        label: 'Possessive Pronouns (мой / твой / свой)',
        children: caseGenderLeaves('ru_pron_poss'),
      },
      { id: 'ru_pron_dem', label: 'Demonstratives (этот / тот)' },
    ],
  },
];

const GERMAN_TREE: GrammarTreeNode[] = [
  {
    id: 'de_cases',
    label: 'Cases & Articles',
    nativeLabel: 'Kasus & Artikel',
    children: [
      { id: 'de_nom', label: 'Nominative', nativeLabel: 'Nominativ', children: caseGenderLeaves('de_nom') },
      { id: 'de_acc', label: 'Accusative', nativeLabel: 'Akkusativ', children: caseGenderLeaves('de_acc') },
      { id: 'de_dat', label: 'Dative', nativeLabel: 'Dativ', children: caseGenderLeaves('de_dat') },
      { id: 'de_gen', label: 'Genitive', nativeLabel: 'Genitiv', children: caseGenderLeaves('de_gen') },
    ],
  },
  {
    id: 'de_adj',
    label: 'Adjective Declension',
    nativeLabel: 'Adjektivdeklination',
    children: [
      { id: 'de_adj_weak', label: 'After Definite Articles (der / die / das)' },
      { id: 'de_adj_mixed', label: 'After Indefinite Articles (ein / kein / mein)' },
      { id: 'de_adj_strong', label: 'Without Article (Strong Endings)' },
    ],
  },
  {
    id: 'de_verbs',
    label: 'Verbs & Tenses',
    nativeLabel: 'Verben & Zeitformen',
    children: [
      {
        id: 'de_pres',
        label: 'Present Tense',
        nativeLabel: 'Präsens',
        children: [
          { id: 'de_pres_reg', label: 'Regular Conjugation' },
          { id: 'de_pres_stem', label: 'Stem-Vowel Changing Verbs' },
          { id: 'de_pres_modal', label: 'Modal Verbs (können / müssen / wollen)' },
          { id: 'de_pres_sep', label: 'Separable Prefix Verbs' },
        ],
      },
      {
        id: 'de_perf',
        label: 'Present Perfect',
        nativeLabel: 'Perfekt',
        children: [
          { id: 'de_perf_haben', label: 'Auxiliary haben + Partizip II' },
          { id: 'de_perf_sein', label: 'Auxiliary sein + Partizip II' },
        ],
      },
      { id: 'de_prat', label: 'Simple Past', nativeLabel: 'Präteritum' },
      { id: 'de_fut', label: 'Future I', nativeLabel: 'Futur I (werden)' },
      { id: 'de_konj2', label: 'Subjunctive II', nativeLabel: 'Konjunktiv II' },
      { id: 'de_passiv', label: 'Passive Voice', nativeLabel: 'Passiv' },
    ],
  },
  {
    id: 'de_prep_syntax',
    label: 'Prepositions & Word Order',
    nativeLabel: 'Präpositionen & Satzbau',
    children: [
      { id: 'de_prep_acc', label: 'Accusative Prepositions (für / durch / ohne)' },
      { id: 'de_prep_dat', label: 'Dative Prepositions (mit / nach / bei / von)' },
      { id: 'de_prep_two', label: 'Two-Way Prepositions (Wechselpräpositionen)' },
      { id: 'de_sub_clause', label: 'Subordinate Clauses (weil / dass / obwohl)' },
    ],
  },
];

const SPANISH_TREE: GrammarTreeNode[] = [
  {
    id: 'es_indicative',
    label: 'Indicative Tenses',
    nativeLabel: 'Indicativo',
    children: [
      {
        id: 'es_pres',
        label: 'Present Tense',
        nativeLabel: 'Presente',
        children: [
          { id: 'es_pres_ar', label: 'Regular -ar Verbs' },
          { id: 'es_pres_er', label: 'Regular -er Verbs' },
          { id: 'es_pres_ir', label: 'Regular -ir Verbs' },
          { id: 'es_pres_stem', label: 'Stem-Changing (e→ie, o→ue, e→i)' },
        ],
      },
      {
        id: 'es_past',
        label: 'Past Tenses',
        nativeLabel: 'Pasado',
        children: [
          { id: 'es_pret', label: 'Preterite (Pretérito Indefinido)' },
          { id: 'es_impf', label: 'Imperfect (Pretérito Imperfecto)' },
          { id: 'es_pret_vs_impf', label: 'Preterite vs. Imperfect Contrast' },
          { id: 'es_pres_perf', label: 'Present Perfect (Pretérito Perfecto)' },
        ],
      },
      {
        id: 'es_fut_cond',
        label: 'Future & Conditional',
        children: [
          { id: 'es_fut_simple', label: 'Simple Future (Futuro Simple)' },
          { id: 'es_fut_ir', label: 'Near Future (ir + a + inf.)' },
          { id: 'es_cond', label: 'Conditional (Condicional Simple)' },
        ],
      },
    ],
  },
  {
    id: 'es_subjunctive',
    label: 'Subjunctive Mood',
    nativeLabel: 'Subjuntivo',
    children: [
      { id: 'es_subj_pres', label: 'Present Subjunctive' },
      { id: 'es_subj_impf', label: 'Imperfect Subjunctive' },
      { id: 'es_subj_si', label: 'Conditional Si-Clauses' },
    ],
  },
  {
    id: 'es_contrasts',
    label: 'Core Distinctions & Pronouns',
    children: [
      { id: 'es_ser_estar', label: 'Ser vs. Estar' },
      { id: 'es_por_para', label: 'Por vs. Para' },
      { id: 'es_saber_conocer', label: 'Saber vs. Conocer' },
      { id: 'es_obj_pron', label: 'Direct & Indirect Object Pronouns' },
      { id: 'es_refl', label: 'Reflexive Verbs' },
    ],
  },
  {
    id: 'es_agreement',
    label: 'Gender, Number & Articles',
    children: [
      ...genderNumberLeaves('es_agree'),
      { id: 'es_articles', label: 'Definite & Indefinite Articles' },
    ],
  },
];

const FRENCH_TREE: GrammarTreeNode[] = [
  {
    id: 'fr_verbs',
    label: 'Verb Tenses & Moods',
    nativeLabel: 'Temps et modes',
    children: [
      {
        id: 'fr_pres',
        label: 'Present Tense',
        nativeLabel: 'Présent',
        children: [
          { id: 'fr_pres_er', label: '1st Group (-er)' },
          { id: 'fr_pres_ir', label: '2nd Group (-ir)' },
          { id: 'fr_pres_re', label: '3rd Group (-re / Irregular)' },
          { id: 'fr_pres_refl', label: 'Pronominal / Reflexive Verbs' },
        ],
      },
      {
        id: 'fr_past',
        label: 'Past Tenses',
        children: [
          { id: 'fr_pc_avoir', label: 'Passé Composé with Avoir' },
          { id: 'fr_pc_etre', label: 'Passé Composé with Être & Agreement' },
          { id: 'fr_imparfait', label: 'Imparfait' },
          { id: 'fr_pc_vs_imp', label: 'Passé Composé vs. Imparfait' },
        ],
      },
      {
        id: 'fr_fut_cond',
        label: 'Future, Conditional & Subjunctive',
        children: [
          { id: 'fr_fut_proche', label: 'Futur Proche (aller + inf.)' },
          { id: 'fr_fut_simple', label: 'Futur Simple' },
          { id: 'fr_cond', label: 'Conditionnel Présent' },
          { id: 'fr_subj', label: 'Subjonctif Présent' },
        ],
      },
    ],
  },
  {
    id: 'fr_articles',
    label: 'Articles & Adjective Agreement',
    children: [
      { id: 'fr_art_def_indef', label: 'Definite & Indefinite Articles' },
      { id: 'fr_art_part', label: 'Partitive Articles (du / de la / des / de)' },
      ...genderNumberLeaves('fr_adj'),
    ],
  },
  {
    id: 'fr_pronouns',
    label: 'Pronouns & Prepositions',
    children: [
      { id: 'fr_cod_coi', label: 'Direct (COD) & Indirect (COI) Pronouns' },
      { id: 'fr_y_en', label: 'Pronouns y & en' },
      { id: 'fr_rel', label: 'Relative Pronouns (qui / que / dont / où)' },
      { id: 'fr_prep_geo', label: 'Prepositions of Place (à / en / au / aux)' },
    ],
  },
];

const ARABIC_TREE: GrammarTreeNode[] = [
  {
    id: 'ar_verbs',
    label: 'Verbs — Tenses & Agreement',
    nativeLabel: 'الأفعال والأزمنة',
    children: [
      {
        id: 'ar_pres',
        label: 'Present Tense',
        nativeLabel: 'المضارع',
        children: [
          { id: 'ar_pres_msg', label: 'Masculine Singular' },
          { id: 'ar_pres_fsg', label: 'Feminine Singular' },
          { id: 'ar_pres_dual', label: 'Dual (المثنى)' },
          { id: 'ar_pres_mpl', label: 'Masculine Plural' },
          { id: 'ar_pres_fpl', label: 'Feminine Plural' },
        ],
      },
      {
        id: 'ar_past',
        label: 'Past Tense',
        nativeLabel: 'الماضي',
        children: [
          { id: 'ar_past_msg', label: 'Masculine Singular' },
          { id: 'ar_past_fsg', label: 'Feminine Singular' },
          { id: 'ar_past_dual', label: 'Dual (المثنى)' },
          { id: 'ar_past_pl', label: 'Plural (Masc. & Fem.)' },
        ],
      },
      { id: 'ar_fut', label: 'Future Tense (سـ / سوف)', nativeLabel: 'المستقبل' },
      { id: 'ar_imp', label: 'Imperative', nativeLabel: 'الأمر' },
      { id: 'ar_forms', label: 'Derived Verb Forms (I–X)', nativeLabel: 'الأوزان' },
    ],
  },
  {
    id: 'ar_nouns',
    label: 'Nouns, Idafa & Cases',
    nativeLabel: 'الأسماء والإعراب',
    children: [
      { id: 'ar_def', label: 'Definite Article (الـ) & Agreement' },
      { id: 'ar_plurals', label: 'Dual, Sound Plurals & Broken Plurals' },
      { id: 'ar_idafa', label: 'Idafa Construct', nativeLabel: 'الإضافة' },
      { id: 'ar_cases', label: 'Case Endings (Nominative / Accusative / Genitive)' },
    ],
  },
  {
    id: 'ar_syntax',
    label: 'Pronouns, Prepositions & Negation',
    children: [
      { id: 'ar_attached', label: 'Attached Possessive Pronouns' },
      { id: 'ar_preps', label: 'Prepositions (في / على / إلى / من / مع)' },
      { id: 'ar_neg', label: 'Negation (لا / لم / لن / ليس)' },
    ],
  },
];

const JAPANESE_TREE: GrammarTreeNode[] = [
  {
    id: 'ja_particles',
    label: 'Grammatical Particles',
    nativeLabel: '助詞',
    children: [
      { id: 'ja_wa_ga', label: 'Topic vs. Subject (は vs が)' },
      { id: 'ja_wo', label: 'Direct Object (を)' },
      { id: 'ja_ni_de_he', label: 'Location, Time & Direction (に / で / へ)' },
      { id: 'ja_no_to_mo', label: 'Possession & Listing (の / と / や / も)' },
      { id: 'ja_kara_made', label: 'Origin & Limit (から / まで)' },
    ],
  },
  {
    id: 'ja_verbs',
    label: 'Verb Conjugations',
    nativeLabel: '動詞の活用',
    children: [
      { id: 'ja_masu', label: 'Polite Form (ます / ません / ました)' },
      { id: 'ja_te', label: 'Te-Form (て形 — Requests & Progressive ている)' },
      { id: 'ja_plain_neg', label: 'Plain Negative (ない形)' },
      { id: 'ja_ta', label: 'Plain Past (た形)' },
      { id: 'ja_pot', label: 'Potential Form (可能形)' },
      { id: 'ja_pass_caus', label: 'Passive & Causative (受身・使役)' },
    ],
  },
  {
    id: 'ja_adj_keigo',
    label: 'Adjectives & Politeness',
    children: [
      { id: 'ja_i_adj', label: 'い-Adjectives (Present / Past / Negative)' },
      { id: 'ja_na_adj', label: 'な-Adjectives (Present / Past / Negative)' },
      { id: 'ja_keigo', label: 'Honorific & Humble Speech (敬語)' },
    ],
  },
];

const ENGLISH_TREE: GrammarTreeNode[] = [
  {
    id: 'en_tenses',
    label: 'Verb Tenses',
    children: [
      {
        id: 'en_pres',
        label: 'Present Tenses',
        children: [
          { id: 'en_pres_simple', label: 'Present Simple' },
          { id: 'en_pres_cont', label: 'Present Continuous' },
          { id: 'en_pres_perf', label: 'Present Perfect' },
          { id: 'en_pres_perf_cont', label: 'Present Perfect Continuous' },
        ],
      },
      {
        id: 'en_past',
        label: 'Past Tenses',
        children: [
          { id: 'en_past_simple', label: 'Past Simple' },
          { id: 'en_past_cont', label: 'Past Continuous' },
          { id: 'en_past_perf', label: 'Past Perfect' },
        ],
      },
      {
        id: 'en_fut',
        label: 'Future Forms',
        children: [
          { id: 'en_fut_will', label: 'Will (Predictions & Decisions)' },
          { id: 'en_fut_going', label: 'Be Going To (Plans)' },
          { id: 'en_fut_perf', label: 'Future Continuous & Future Perfect' },
        ],
      },
    ],
  },
  {
    id: 'en_modals_cond',
    label: 'Conditionals, Modals & Voice',
    children: [
      { id: 'en_cond_01', label: 'Zero & First Conditional' },
      { id: 'en_cond_23', label: 'Second & Third Conditional' },
      { id: 'en_modals', label: 'Modal Verbs (must / should / might / could)' },
      { id: 'en_passive', label: 'Passive Voice' },
    ],
  },
  {
    id: 'en_determiners',
    label: 'Articles, Prepositions & Clauses',
    children: [
      { id: 'en_articles', label: 'Articles (a / an / the / zero article)' },
      { id: 'en_preps', label: 'Prepositions of Time & Place (in / on / at)' },
      { id: 'en_ger_inf', label: 'Gerunds vs. Infinitives' },
      { id: 'en_relative', label: 'Relative Clauses (who / which / that / whose)' },
    ],
  },
];

const ITALIAN_TREE: GrammarTreeNode[] = [
  {
    id: 'it_verbs',
    label: 'Verb Tenses & Moods',
    nativeLabel: 'Verbi',
    children: [
      {
        id: 'it_pres',
        label: 'Present Indicative (-are / -ere / -ire)',
        children: [
          { id: 'it_pres_are', label: '-are Verbs' },
          { id: 'it_pres_ere', label: '-ere Verbs' },
          { id: 'it_pres_ire', label: '-ire & -isc- Verbs' },
        ],
      },
      { id: 'it_passato', label: 'Passato Prossimo (avere vs. essere)' },
      { id: 'it_imperfetto', label: 'Imperfetto & Contrast with Passato Prossimo' },
      { id: 'it_futuro', label: 'Futuro Semplice' },
      { id: 'it_cond', label: 'Condizionale' },
      { id: 'it_cong', label: 'Congiuntivo (Subjunctive)' },
    ],
  },
  {
    id: 'it_nouns',
    label: 'Articles, Gender & Prepositions',
    children: [
      { id: 'it_articles', label: 'Definite & Indefinite Articles (il/lo/la/gli/le)' },
      ...genderNumberLeaves('it_adj'),
      { id: 'it_prep_art', label: 'Articulated Prepositions (del / al / nel / sul)' },
      { id: 'it_pronouns', label: 'Direct, Indirect & Ci/Ne Pronouns' },
    ],
  },
];

const PORTUGUESE_TREE: GrammarTreeNode[] = [
  {
    id: 'pt_verbs',
    label: 'Verb Tenses & Moods',
    nativeLabel: 'Verbos',
    children: [
      { id: 'pt_pres', label: 'Present Indicative (-ar / -er / -ir)' },
      { id: 'pt_pret_perf', label: 'Pretérito Perfeito' },
      { id: 'pt_pret_impf', label: 'Pretérito Imperfeito' },
      { id: 'pt_fut', label: 'Future (ir + inf. & Futuro do Presente)' },
      { id: 'pt_subj', label: 'Subjunctive (Presente / Imperfeito / Futuro)' },
    ],
  },
  {
    id: 'pt_core',
    label: 'Core Distinctions & Agreement',
    children: [
      { id: 'pt_ser_estar', label: 'Ser vs. Estar' },
      { id: 'pt_contractions', label: 'Preposition Contractions (do / na / pelo / ao)' },
      ...genderNumberLeaves('pt_adj'),
      { id: 'pt_pronouns', label: 'Object & Reflexive Pronouns' },
    ],
  },
];

const POLISH_UKRAINIAN_CASES = (prefix: string): GrammarTreeNode[] => [
  {
    id: `${prefix}_cases`,
    label: 'Noun & Adjective Cases',
    children: [
      { id: `${prefix}_nom`, label: 'Nominative', children: caseGenderLeaves(`${prefix}_nom`) },
      { id: `${prefix}_gen`, label: 'Genitive', children: caseGenderLeaves(`${prefix}_gen`) },
      { id: `${prefix}_dat`, label: 'Dative', children: caseGenderLeaves(`${prefix}_dat`) },
      { id: `${prefix}_acc`, label: 'Accusative', children: caseGenderLeaves(`${prefix}_acc`, true) },
      { id: `${prefix}_ins`, label: 'Instrumental', children: caseGenderLeaves(`${prefix}_ins`) },
      { id: `${prefix}_loc`, label: 'Locative', children: caseGenderLeaves(`${prefix}_loc`) },
      { id: `${prefix}_voc`, label: 'Vocative', children: caseGenderLeaves(`${prefix}_voc`) },
    ],
  },
  {
    id: `${prefix}_verbs`,
    label: 'Verbs — Tenses & Aspect',
    children: [
      { id: `${prefix}_pres`, label: 'Present Tense Conjugation' },
      {
        id: `${prefix}_past`,
        label: 'Past Tense',
        children: [
          { id: `${prefix}_past_m`, label: 'Masculine' },
          { id: `${prefix}_past_f`, label: 'Feminine' },
          { id: `${prefix}_past_n`, label: 'Neuter' },
          { id: `${prefix}_past_pl`, label: 'Plural' },
        ],
      },
      { id: `${prefix}_fut`, label: 'Future Tense (Imperfective & Perfective)' },
      { id: `${prefix}_aspect`, label: 'Verbal Aspect Contrast' },
    ],
  },
];

const KOREAN_TREE: GrammarTreeNode[] = [
  {
    id: 'ko_particles',
    label: 'Particles',
    nativeLabel: '조사',
    children: [
      { id: 'ko_topic_subj', label: 'Topic (은/는) vs. Subject (이/가)' },
      { id: 'ko_obj', label: 'Object Marker (을/를)' },
      { id: 'ko_loc', label: 'Location & Time (에 / 에서 / 으로)' },
      { id: 'ko_conj', label: 'Connectors (와/과 / 하고 / 도)' },
    ],
  },
  {
    id: 'ko_verbs',
    label: 'Verb Conjugation & Speech Levels',
    children: [
      { id: 'ko_pres_yo', label: 'Polite Present (-아/어요)' },
      { id: 'ko_past_yo', label: 'Polite Past (-았/었어요)' },
      { id: 'ko_fut', label: 'Future (-(으)ㄹ 거예요)' },
      { id: 'ko_honorific', label: 'Honorifics (-(으)시-)' },
      { id: 'ko_connectives', label: 'Clause Connectors (-고 / -아서 / -(으)면)' },
    ],
  },
];

const MANDARIN_TREE: GrammarTreeNode[] = [
  {
    id: 'zh_aspect',
    label: 'Aspect & Tense Particles',
    nativeLabel: '动态助词',
    children: [
      { id: 'zh_le', label: 'Completed Action & Change of State (了)' },
      { id: 'zh_guo', label: 'Past Experience (过)' },
      { id: 'zh_zhe_zai', label: 'Ongoing / Continuous (在 / 着)' },
      { id: 'zh_neg', label: 'Negation (不 vs. 没 / 没有)' },
    ],
  },
  {
    id: 'zh_structures',
    label: 'Sentence Structures & Measure Words',
    children: [
      { id: 'zh_classifiers', label: 'Measure Words / Classifiers (个 / 本 / 张 / 只)' },
      { id: 'zh_de', label: 'Structural Particles (的 / 得 / 地)' },
      { id: 'zh_ba_bei', label: '把-Construction & 被-Passive' },
      { id: 'zh_comp', label: 'Comparisons (比 / 没有 / 一样)' },
    ],
  },
];

const UNIVERSAL_FALLBACK_TREE: GrammarTreeNode[] = [
  {
    id: 'gen_verbs',
    label: 'Verbs & Tenses',
    children: [
      {
        id: 'gen_pres',
        label: 'Present Tense',
        children: [
          { id: 'gen_pres_sg', label: 'Singular Subjects' },
          { id: 'gen_pres_pl', label: 'Plural Subjects' },
          { id: 'gen_pres_neg', label: 'Negative & Questions' },
        ],
      },
      {
        id: 'gen_past',
        label: 'Past Tense',
        children: [
          { id: 'gen_past_sg', label: 'Singular Subjects' },
          { id: 'gen_past_pl', label: 'Plural Subjects' },
        ],
      },
      {
        id: 'gen_fut',
        label: 'Future Tense',
        children: [
          { id: 'gen_fut_sg', label: 'Singular Subjects' },
          { id: 'gen_fut_pl', label: 'Plural Subjects' },
        ],
      },
      { id: 'gen_imp', label: 'Imperative & Modal Verbs' },
    ],
  },
  {
    id: 'gen_nouns',
    label: 'Nouns, Gender & Modifiers',
    children: [
      { id: 'gen_gender_num', label: 'Gender & Number Agreement' },
      { id: 'gen_articles', label: 'Definite & Indefinite Determiners' },
      { id: 'gen_adj', label: 'Adjectives & Comparatives' },
    ],
  },
  {
    id: 'gen_syntax',
    label: 'Pronouns, Prepositions & Syntax',
    children: [
      { id: 'gen_pronouns', label: 'Personal & Possessive Pronouns' },
      { id: 'gen_prepositions', label: 'Prepositions of Time & Place' },
      { id: 'gen_clauses', label: 'Conjunctions & Subordinate Clauses' },
    ],
  },
];

const LANGUAGE_TREES: Record<string, GrammarTreeNode[]> = {
  hebrew: HEBREW_TREE,
  עברית: HEBREW_TREE,
  russian: RUSSIAN_TREE,
  русский: RUSSIAN_TREE,
  german: GERMAN_TREE,
  deutsch: GERMAN_TREE,
  spanish: SPANISH_TREE,
  español: SPANISH_TREE,
  french: FRENCH_TREE,
  français: FRENCH_TREE,
  arabic: ARABIC_TREE,
  العربية: ARABIC_TREE,
  japanese: JAPANESE_TREE,
  日本語: JAPANESE_TREE,
  english: ENGLISH_TREE,
  italian: ITALIAN_TREE,
  italiano: ITALIAN_TREE,
  portuguese: PORTUGUESE_TREE,
  português: PORTUGUESE_TREE,
  polish: POLISH_UKRAINIAN_CASES('pl'),
  polski: POLISH_UKRAINIAN_CASES('pl'),
  ukrainian: POLISH_UKRAINIAN_CASES('uk'),
  українська: POLISH_UKRAINIAN_CASES('uk'),
  korean: KOREAN_TREE,
  한국어: KOREAN_TREE,
  'mandarin chinese': MANDARIN_TREE,
  chinese: MANDARIN_TREE,
  中文: MANDARIN_TREE,
};

export function getGrammarTreeForLanguage(languageName: string): GrammarTreeNode[] {
  const key = languageName.trim().toLowerCase();
  return LANGUAGE_TREES[key] ?? UNIVERSAL_FALLBACK_TREE;
}

export function getDescendantLeafIds(node: GrammarTreeNode): string[] {
  if (!node.children || node.children.length === 0) {
    return [node.id];
  }
  const leaves: string[] = [];
  for (const child of node.children) {
    leaves.push(...getDescendantLeafIds(child));
  }
  return leaves;
}

export interface FlattenedRulePath {
  id: string;
  pathLabel: string;
  shortLabel: string;
}

export function flattenLeafPaths(
  nodes: GrammarTreeNode[],
  ancestors: string[] = []
): Map<string, FlattenedRulePath> {
  const result = new Map<string, FlattenedRulePath>();

  const walk = (list: GrammarTreeNode[], trail: string[]) => {
    for (const node of list) {
      const display = node.nativeLabel ? `${node.label} (${node.nativeLabel})` : node.label;
      const nextTrail = [...trail, display];
      if (!node.children || node.children.length === 0) {
        const shortTrail = nextTrail.slice(-2).join(' › ');
        result.set(node.id, {
          id: node.id,
          pathLabel: nextTrail.join(' › '),
          shortLabel: shortTrail,
        });
      } else {
        walk(node.children, nextTrail);
      }
    }
  };

  walk(nodes, ancestors);
  return result;
}
