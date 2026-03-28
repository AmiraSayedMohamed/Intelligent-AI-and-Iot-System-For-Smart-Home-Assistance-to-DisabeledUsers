import React from 'react';
    import '@radix-ui/themes/styles.css';
    import { Theme } from '@radix-ui/themes';
    import { ToastContainer } from 'react-toastify';
    import 'react-toastify/dist/ReactToastify.css';
    import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

    import Home from './src/pages/Home.tsx';
    import Calibration from './src/pages/Calibration.tsx';
    import NotFound from './src/pages/NotFound.tsx';
    import { EyeTrackingProvider } from './src/context/EyeTrackingContext.tsx';

    const App: React.FC = () => {
      return (
        <Theme appearance="light" accentColor="indigo" radius="large" scaling="100%">
          <EyeTrackingProvider>
            <Router>
              <main className="min-h-screen font-sans selection:bg-primary/20">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/calibration" element={<Calibration />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
                <ToastContainer
                  position="bottom-right"
                  autoClose={3000}
                  hideProgressBar={false}
                  newestOnTop
                  closeOnClick
                  rtl={false}
                  pauseOnFocusLoss
                  draggable
                  pauseOnHover
                  theme="colored"
                />
              </main>
            </Router>
          </EyeTrackingProvider>
        </Theme>
      );
    }

    export default App;