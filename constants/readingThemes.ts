/**
 * De qué puede hablar un domingo y de qué puede hablar una canción: los temas
 * con los que «Canciones para esta semana» empareja las lecturas con el
 * cantoral (`utils/readingThemes.ts`). Solo datos, sin lógica.
 *
 * `label` es lo ÚNICO que se enseña como motivo: una o dos palabras, tres como
 * mucho. `words` va sin tildes y en minúscula, separado por espacios:
 *   - `luz` es esa palabra y nada más;
 *   - `alumbr*` es todo lo que empiece así;
 *   - `no_temas` son dos o más palabras seguidas.
 * Palabras que engañan, fuera: «vino» (de venir), «discípulos» (salen en todos
 * los evangelios), «Señor»… Añadir un tema o una palabra no toca la lógica.
 */
export interface ReadingTheme {
  id: string;
  label: string;
  words: string;
  /** Lo que se le parece y no es: «espíritu inmundo», «María Magdalena». */
  not?: string;
}

export const READING_THEMES: readonly ReadingTheme[] = [
  {
    id: 'luz',
    label: 'Luz',
    words:
      'luz luces alumbr* ilumin* brill* resplandor* resplandec* tiniebla* oscuridad* oscuras lampara* sal_de_la_tierra sois_la_sal claridad*',
  },
  {
    id: 'agua',
    label: 'Agua',
    words:
      'agua aguas bautis* bautiz* jordan sed sediento* fuente* manantial* pozo lluvia* samaritan* cascada*',
  },
  {
    id: 'espiritu',
    label: 'Espíritu Santo',
    words: 'espiritu ruah paloma fuego llamarada* soplo soplas',
    not: 'espiritu_inmundo espiritus_inmundos mal_espiritu',
  },
  {
    id: 'seguir',
    label: 'Seguir a Jesús',
    words:
      'sigueme seguidme siguieron seguirte seguirle te_seguire te_sigo seguir_a_jesus venid_conmigo venid_en_pos en_pos_de_mi pescador* redes barca llamaste me_has_llamado te_he_llamado me_llamas aqui_estoy vocacion* sigues_llamando',
  },
  {
    id: 'envio',
    label: 'Anunciar',
    words:
      'anunci* proclam* predic* evangeliz* mision* mensajero* envio_mensaj* enviame envianos os_envio te_envio me_envia buena_noticia buenas_noticias id_al_mundo id_y testigo* profeta*',
  },
  {
    id: 'pan',
    label: 'Pan',
    words:
      'pan panes mesa comer comed comulg* banquete manjar* mana trigo harina hambre hambrient* saci* caliz copa bodega* eucarist* pan_y_vino vino_y_pan vino_nuevo buen_vino mi_cuerpo mi_sangre tu_cuerpo tu_sangre',
  },
  {
    id: 'pastor',
    label: 'Buen Pastor',
    words: 'pastor pastore* oveja* rebano* redil cayado praderas apacient*',
  },
  {
    id: 'maria',
    label: 'María',
    words:
      'maria virgen gabriel esclava_del_senor hagase_en_mi mare magnificat',
    not: 'maria_magdalena maria_la_magdalena marta_y_maria hermana_maria maria_la_de',
  },
  {
    id: 'espera',
    label: 'El Señor viene',
    words:
      'preparad preparar preparando allanad enderez* velad vigilad vigilantes velando adviento viene_el_senor senor_viene esta_cerca se_acerca vendra vendras vuelvas ven_senor',
  },
  {
    id: 'esperanza',
    label: 'Esperanza',
    words: 'esper*',
  },
  {
    id: 'consuelo',
    label: 'Consuelo',
    words: 'consol* consuel* lagrimas enjug* afligid* abatid*',
  },
  {
    id: 'camino',
    label: 'Camino',
    words:
      'camino caminos camina* caminar sendero* senda* peregrin* andar pasos',
  },
  {
    id: 'perdon',
    label: 'Perdón',
    words:
      'perdon* pecado* pecador* misericord* arrepent* convert* convierte* conversion compasi* compadec* culpa* reconcili* setenta',
  },
  {
    id: 'amor',
    label: 'Amor',
    words:
      'amor amar amad amaos amado amados amarte amando amamos ama_a amas ame amo amigo* projimo ternura caritas',
  },
  { id: 'paz', label: 'Paz', words: 'paz pacific* shalom' },
  {
    id: 'alegria',
    label: 'Alegría',
    words:
      'alegr* gozo* goza* jubil* regocij* dichos* bienaventurad* feliz felic* fiesta* desbordo*',
  },
  {
    id: 'alabanza',
    label: 'Alabanza',
    words:
      'alab* aclam* cantad canto_nuevo cantico* bendigo bendecid bendice* bendigamos himno* glorific* ensalz* vitores dad_gracias hosanna',
  },
  {
    id: 'confianza',
    label: 'Confianza',
    words:
      'no_temas no_temais no_temere no_tengo_miedo no_tengais_miedo miedo* temor_a confi* refugio roca fortaleza auxili* amparo tempestad* tormenta* turbe',
  },
  {
    id: 'pobres',
    label: 'Los pobres',
    words:
      'pobre* humild* oprimid* huerfan* viuda* justicia necesitad* desvalid* excluid* marginad*',
  },
  {
    id: 'libertad',
    label: 'Libertad',
    words: 'libertad libre libres liber* cautiv* cadena* prision esclavitud',
  },
  {
    id: 'cruz',
    label: 'Cruz',
    words:
      'cruz crucific* calvario getsemani clavos clavado pasion espinas dar_la_vida dio_la_vida diste_tu_vida das_la_vida padec*',
  },
  {
    id: 'resurreccion',
    label: 'Resurrección',
    words:
      'resucit* resurreccion sepulcro vencedor vencio_a_la_muerte vencido_a_la_muerte esta_vivo el_que_vive',
  },
  {
    id: 'fruto',
    label: 'Dar fruto',
    words:
      'fruto* semilla* sembr* siembra* sembrador grano mostaza vina vid sarmiento* cosecha* mies higuera raiz raices germin* florec* brot*',
  },
  {
    id: 'reino',
    label: 'Reino de Dios',
    words: 'reino reinar reinara rey reyes trono',
  },
  {
    id: 'palabra',
    label: 'La Palabra',
    words:
      'tu_palabra su_palabra mi_palabra mis_palabras tus_palabras palabra_de_dios palabra_del_senor palabras_de_vida escuch* habla_senor habla_que tu_voz su_voz mi_voz el_verbo evangelio',
  },
  {
    id: 'comunidad',
    label: 'Comunidad',
    words:
      'comunidad* iglesia unidos unidad juntos juntas fratern* hermandad compart* un_solo_cuerpo miembros reunid* nos_reunimos',
  },
  {
    id: 'creacion',
    label: 'Creación',
    words:
      'creacion creador creatura* criatura* firmamento estrella* montana* mares universo oceano* luna sol',
  },
  {
    id: 'servir',
    label: 'Servir',
    words:
      'servir servid* servicio sirv* siervo* lavar_los_pies lavarles_los_pies entreg* ofrec* ofrend* talento*',
  },
  {
    id: 'alianza',
    label: 'Alianza',
    words: 'alianza* boda* novio esposa esposo cana arco_iris',
  },
  {
    id: 'sanar',
    label: 'Curar',
    words:
      'cura curar curo curacion* curando sana sanas sanar sanado sanador heridas herida enferm* lepros* ciego* sordo* cojo* paralitic* demonios levantate',
  },
  {
    id: 'nacimiento',
    label: 'Nacimiento',
    words:
      'belen pesebre portal ha_nacido nacido nacio nacera nacimiento emmanuel enmanuel pastorcito* navidad',
  },
  {
    id: 'oracion',
    label: 'Oración',
    words: 'orar oracion* orad rezar rezo plegaria* pedid pedir llamad',
  },
  {
    id: 'fe',
    label: 'Fe',
    words: 'fe creer creo creed creyo creemos creyeron increible credo',
  },
  {
    id: 'buscar',
    label: 'Buscar a Dios',
    words:
      'busc* tu_rostro tu_presencia donde_vives encontre encontrado encontrarte sediento',
  },
  {
    id: 'sencillez',
    label: 'Sencillez',
    words:
      'como_ninos como_un_nino los_ninos sencill* pequen* ultimo* humildad',
  },
];
