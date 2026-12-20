import {
  IonAccordion,
  IonAccordionGroup,
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';

/** Instrucciones de uso dentro de la app. */
const SECCIONES: { titulo: string; contenido: React.ReactNode }[] = [
  {
    titulo: '1. Primera vez: Ajustes',
    contenido: (
      <ol>
        <li>Toca el engrane (arriba a la derecha en Mis publicaciones).</li>
        <li>
          Captura el <b>App ID</b> y la <b>Secret Key</b> de tu aplicación en developers.mercadolibre.com.mx (Mis
          aplicaciones). Aparecen cuando Mercado Libre la aprueba.
        </li>
        <li>
          Deja la <b>Redirect URI</b> como viene. Debe ser igual a la registrada en el DevCenter.
        </li>
        <li>
          Toca <b>Iniciar sesión</b>: se abre Mercado Libre dentro de la app, entras con tu cuenta y aceptas. La ventana
          se cierra sola y verás tu usuario.
        </li>
      </ol>
    ),
  },
  {
    titulo: '2. Mis publicaciones',
    contenido: (
      <ul>
        <li>Activas, Pausadas o Todas, con foto, precio, disponibles y vendidos.</li>
        <li>Desliza hacia abajo para refrescar.</li>
        <li>Toca una publicación para ver su detalle, o <b>+</b> para crear una nueva.</li>
      </ul>
    ),
  },
  {
    titulo: '3. Nueva publicación',
    contenido: (
      <ol>
        <li>
          <b>Fotos:</b> Cámara o Galería. La primera es la portada (fondo claro, producto completo). La ✕ quita una foto.
          <b> Copiar prompt para mejorar fotos</b> copia instrucciones para un editor de imágenes con IA (ChatGPT,
          Gemini…): fondo blanco, luz pareja y encuadre, sin cambiar el producto. Pégalo junto con una foto a la vez y
          revisa el resultado: si el producto ya no se ve igual, usa la original.
        </li>
        <li>
          <b>Claude (opcional):</b> escribe datos extra (por ejemplo "incluye caja y cargador") y toca{' '}
          <b>Pedir a Claude</b>; en el menú de compartir elige la app de Claude. La petición se copia sola: si en Claude
          solo aparecen las fotos, mantén presionado el cuadro de mensaje, toca Pegar y envía. Copia el bloque de texto que responde,
          regresa y toca <b>Pegar respuesta</b>: se llenan título, descripción, precio, condición, marca y modelo.
        </li>
        <li>
          <b>Título</b> (máximo 60 caracteres) y <b>Buscar categoría</b>: Mercado Libre sugiere varias y elige la
          primera; puedes cambiarla.
        </li>
        <li>
          <b>Condición:</b> Nuevo o Usado.
        </li>
        <li>
          <b>Características:</b> las que pide la categoría. Las de * son obligatorias; "Mostrar las opcionales" enseña
          las demás.
        </li>
        <li>
          <b>Venta:</b> precio en pesos, cantidad, tipo de publicación (Clásica o Premium cambian la comisión y la
          exposición), garantía y descripción (sin teléfonos ni enlaces).
        </li>
        <li>
          <b>Cuánto recibes:</b> debajo de Venta se ve, por cada unidad vendida, el precio menos la comisión exacta de
          Mercado Libre, el envío gratis (si lo activas y capturas medidas y peso) y las retenciones de ISR e IVA (cambian
          si tienes o no RFC registrado). Se recalcula al cambiar el precio o el tipo de publicación.
        </li>
        <li>
          <b>Revisar y publicar:</b> te dice si falta algo; si no, sube las fotos y valida con Mercado Libre sin publicar.
          Si algo no pasa, muestra el motivo. Al final pide confirmar; solo al tocar <b>Publicar</b> se crea la
          publicación.
        </li>
      </ol>
    ),
  },
  {
    titulo: 'Sin internet: borradores',
    contenido: (
      <ul>
        <li>
          Todo lo que capturas en una publicación nueva se guarda solo en el teléfono como <b>borrador</b>, con o sin
          internet: fotos, título, condición, precio, cantidad, garantía y descripción.
        </li>
        <li>Sin conexión aparece un aviso; la categoría, las características y la publicación esperan a que haya internet.</li>
        <li>
          En Mis publicaciones, la pestaña <b>Borradores</b> los muestra. Toca uno para seguir; cuando tengas conexión,
          busca la categoría, completa las características y publica. Al publicarse, el borrador se borra solo.
        </li>
        <li>Desliza un borrador a la izquierda para borrarlo.</li>
      </ul>
    ),
  },
  {
    titulo: '4. Detalle de una publicación',
    contenido: (
      <ul>
        <li>Cambia precio, disponibles o descripción y toca <b>Guardar cambios</b>.</li>
        <li><b>Pausar</b> o <b>Reactivar</b>.</li>
        <li><b>Ver en Mercado Libre</b> abre la publicación en el navegador.</li>
        <li>
          <b>Finalizar publicación</b> pide confirmación: no se puede deshacer, habría que publicar de nuevo.
        </li>
      </ul>
    ),
  },
  {
    titulo: 'Actualizar la app',
    contenido: (
      <ul>
        <li>Cuando hay una versión nueva aparece un aviso en Mis publicaciones con el botón <b>Actualizar</b>.</li>
        <li>También puedes ir a <b>Ajustes → Buscar actualización</b>.</li>
        <li>La primera vez Android pide permitir instalar apps desde Publicador ML.</li>
      </ul>
    ),
  },
  {
    titulo: 'Lo que todavía no hace',
    contenido: (
      <ul>
        <li>Preguntas y ventas.</li>
        <li>Variaciones (tallas, colores).</li>
        <li>Envío por publicación: usa el configurado en tu cuenta de Mercado Libre.</li>
        <li>
          Algunas categorías nuevas piden un dato llamado <i>family_name</i>; si al validar aparece ese error, hay que
          agregarlo a la app.
        </li>
      </ul>
    ),
  },
];

const Ayuda: React.FC = () => (
  <IonPage>
    <IonHeader>
      <IonToolbar color="primary">
        <IonButtons slot="start">
          <IonBackButton defaultHref="/inicio" />
        </IonButtons>
        <IonTitle>Cómo funciona</IonTitle>
      </IonToolbar>
    </IonHeader>
    <IonContent>
      <p className="nota ion-padding">
        Publicador ML habla directo con Mercado Libre: tus datos y tu sesión se guardan solo en este teléfono.
      </p>
      <IonAccordionGroup multiple value={['1. Primera vez: Ajustes']}>
        {SECCIONES.map((s) => (
          <IonAccordion key={s.titulo} value={s.titulo}>
            <IonItem slot="header">
              <IonLabel>{s.titulo}</IonLabel>
            </IonItem>
            <div slot="content" className="ayuda">
              {s.contenido}
            </div>
          </IonAccordion>
        ))}
      </IonAccordionGroup>
    </IonContent>
  </IonPage>
);

export default Ayuda;
