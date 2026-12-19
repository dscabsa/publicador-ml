import { IonInput, IonItem, IonLabel, IonList, IonListHeader, IonSpinner, IonToggle } from '@ionic/react';
import { useEffect, useState } from 'react';
import { guardarAjustes, leerAjustes, mensaje } from '../services/ajustes';
import { retenciones } from '../services/impuestos';
import { comision, costoEnvioGratis, moneda, type Comision, type Paquete } from '../services/ml';

export interface Calculo {
  precio: number;
  comision: Comision;
  envio: number | null;
  isr: number;
  iva: number;
  recibes: number;
}

interface Props {
  precio: number;
  categoriaId?: string;
  tipo: string;
  condicion: string;
  /** Avisa el último cálculo para mostrarlo al confirmar. */
  onCalculo?: (c: Calculo | null) => void;
}

/** Desglose de lo que recibes por unidad vendida: comisión de Mercado Libre, envío gratis y retenciones. */
const Ganancia: React.FC<Props> = ({ precio, categoriaId, tipo, condicion, onCalculo }) => {
  const [conRfc, setConRfc] = useState(true);
  const [conEnvio, setConEnvio] = useState(false);
  const [paq, setPaq] = useState<Paquete>({ largo: 0, ancho: 0, alto: 0, peso: 0 });
  const [com, setCom] = useState<Comision | null>(null);
  const [envio, setEnvio] = useState<number | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    leerAjustes().then((a) => setConRfc(a.conRfc));
  }, []);

  // comisión: se consulta cuando el precio deja de cambiar
  useEffect(() => {
    setCom(null);
    setError('');
    if (!(precio > 0) || !categoriaId || !tipo) return;
    let vivo = true;
    const t = setTimeout(async () => {
      setCargando(true);
      try {
        const c = await comision(precio, categoriaId, tipo);
        if (vivo) setCom(c);
      } catch (e) {
        if (vivo) setError(mensaje(e));
      } finally {
        if (vivo) setCargando(false);
      }
    }, 600);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [precio, categoriaId, tipo]);

  const paqueteListo = paq.largo > 0 && paq.ancho > 0 && paq.alto > 0 && paq.peso > 0;
  useEffect(() => {
    setEnvio(null);
    if (!conEnvio || !paqueteListo || !(precio > 0) || !categoriaId || !tipo) return;
    let vivo = true;
    const t = setTimeout(() => {
      costoEnvioGratis(paq, precio, categoriaId, tipo, condicion)
        .then((v) => vivo && setEnvio(v))
        .catch((e) => vivo && setError(mensaje(e)));
    }, 600);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [conEnvio, paqueteListo, paq, precio, categoriaId, tipo, condicion]);

  const ret = precio > 0 ? retenciones(precio, conRfc) : null;
  const costoEnvio = conEnvio ? envio : 0;
  const listo = !!com && !!ret && costoEnvio !== null;
  const recibes = listo ? Math.round((precio - com!.total - costoEnvio! - ret!.isr - ret!.iva) * 100) / 100 : null;

  useEffect(() => {
    onCalculo?.(
      listo ? { precio, comision: com!, envio: conEnvio ? envio : null, isr: ret!.isr, iva: ret!.iva, recibes: recibes! } : null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, recibes]);

  const cambiarRfc = (v: boolean) => {
    setConRfc(v);
    guardarAjustes({ conRfc: v });
  };
  const num = (k: keyof Paquete) => (e: CustomEvent) => setPaq((p) => ({ ...p, [k]: Number(e.detail.value) || 0 }));

  const fila = (concepto: string, valor: number | null, negativo = true, nota?: string) => (
    <div className="ganancia-fila">
      <span>
        {concepto}
        {nota && <small>{nota}</small>}
      </span>
      <span>{valor === null ? '…' : `${negativo && valor > 0 ? '−' : ''}${moneda(valor)}`}</span>
    </div>
  );

  return (
    <IonList inset>
      <IonListHeader>
        <IonLabel>Cuánto recibes por cada venta</IonLabel>
      </IonListHeader>
      {!(precio > 0) || !categoriaId || !tipo ? (
        <IonItem lines="none">
          <IonLabel className="nota">Captura el precio y elige categoría y tipo de publicación.</IonLabel>
        </IonItem>
      ) : (
        <div className="ganancia">
          {fila('Precio de venta', precio, false)}
          {fila(
            'Comisión Mercado Libre',
            com?.total ?? null,
            true,
            com ? `${com.porcentaje}%${com.fijo ? ` + ${moneda(com.fijo)} fijo` : ''} · incluye IVA` : undefined,
          )}
          {conEnvio && fila('Envío gratis a tu cargo', paqueteListo ? envio : 0, true, paqueteListo ? 'estimado de Mercado Envíos' : 'captura las medidas')}
          {ret && fila('Retención ISR', ret.isr, true, conRfc ? '2.5% sobre precio sin IVA' : '20% sobre el precio')}
          {ret && fila('Retención IVA', ret.iva, true, conRfc ? '8% (mitad del IVA)' : '16% (IVA completo)')}
          <div className="ganancia-fila ganancia-total">
            <span>Recibes aprox.</span>
            <span>{cargando || recibes === null ? <IonSpinner name="dots" /> : moneda(recibes)}</span>
          </div>
          {error && <p className="error">{error}</p>}
        </div>
      )}
      <IonItem>
        <IonToggle checked={conRfc} onIonChange={(e) => cambiarRfc(e.detail.checked)}>
          Tengo RFC registrado en Mercado Libre
        </IonToggle>
      </IonItem>
      <IonItem lines={conEnvio ? 'full' : 'none'}>
        <IonToggle checked={conEnvio} onIonChange={(e) => setConEnvio(e.detail.checked)}>
          Envío gratis pagado por mí
        </IonToggle>
      </IonItem>
      {conEnvio && (
        <>
          <IonItem>
            <IonInput label="Largo (cm)" labelPlacement="stacked" type="number" inputmode="decimal" onIonInput={num('largo')} />
            <IonInput label="Ancho (cm)" labelPlacement="stacked" type="number" inputmode="decimal" onIonInput={num('ancho')} />
            <IonInput label="Alto (cm)" labelPlacement="stacked" type="number" inputmode="decimal" onIonInput={num('alto')} />
          </IonItem>
          <IonItem lines="none">
            <IonInput label="Peso del paquete (gramos)" labelPlacement="stacked" type="number" inputmode="numeric" onIonInput={num('peso')} />
          </IonItem>
        </>
      )}
      <p className="nota ion-padding-horizontal">
        Las retenciones son pago anticipado de tus impuestos: puedes acreditarlas en tu declaración, pero no te llegan
        con la venta. Arriba de cierto precio Mercado Libre obliga el envío gratis; actívalo para verlo.
      </p>
    </IonList>
  );
};

export default Ganancia;
