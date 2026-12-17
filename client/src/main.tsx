import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { StoreProvider } from './store';
import Layout from './components/Layout';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <Layout>
          <App />
        </Layout>
      </StoreProvider>
    </BrowserRouter>
  </React.StrictMode>
);
