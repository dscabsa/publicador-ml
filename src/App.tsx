import { IonApp, IonRouterOutlet, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { Redirect, Route } from 'react-router-dom';
import Ajustes from './pages/Ajustes';
import Ayuda from './pages/Ayuda';
import Detalle from './pages/Detalle';
import Inicio from './pages/Inicio';
import Nueva from './pages/Nueva';

import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/padding.css';
import '@ionic/react/css/palettes/dark.system.css';
import './theme/variables.css';
import './theme/app.css';

setupIonicReact({ mode: 'md' });

const App: React.FC = () => (
  <IonApp>
    <IonReactRouter>
      <IonRouterOutlet>
        <Route exact path="/inicio" component={Inicio} />
        <Route exact path="/nueva" component={Nueva} />
        <Route exact path="/publicacion/:id" component={Detalle} />
        <Route exact path="/ajustes" component={Ajustes} />
        <Route exact path="/ayuda" component={Ayuda} />
        <Route exact path="/">
          <Redirect to="/inicio" />
        </Route>
      </IonRouterOutlet>
    </IonReactRouter>
  </IonApp>
);

export default App;
