import React from 'react';

const AuthLayout = ({ children }: { children: React.ReactNode, isLogin?: boolean }) => {
  return (
    <div className="min-h-screen bg-[var(--page-bg)] flex items-center justify-center p-4 sm:p-8 animate-fade-scale">
      <div className="max-w-4xl w-full soft-card overflow-hidden flex flex-col md:flex-row h-auto md:h-[600px] shadow-2xl shadow-blue-900/5">
        
        {/* Lado Izquierdo: Imagen de la Moto */}
        <div className="md:w-5/12 hidden md:block relative bg-slate-900">
          <div className="absolute top-6 left-6 flex items-center gap-2 z-20">
            <span className="text-2xl font-extrabold tracking-tight text-white flex items-center gap-1.5">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-blue-400 mr-1">
                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
                <line x1="4" y1="22" x2="4" y2="15"></line>
              </svg>
              Moto<span className="text-blue-400">Care</span>
            </span>
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 to-transparent z-10 mix-blend-multiply"></div>
          <img 
            src="https://images.unsplash.com/photo-1558981403-c5f9899a28bc?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80" 
            alt="Motocicleta" 
            className="w-full h-full object-cover opacity-90 transition-transform duration-1000 hover:scale-110"
          />
        </div>

        {/* Lado Derecho: Formulario */}
        {/* overflow-y-auto + my-auto: centra el contenido corto y permite desplazar el largo (p. ej. QR de 2FA) */}
        <div className="md:w-7/12 p-8 sm:p-14 flex flex-col bg-white relative md:overflow-y-auto">
          {/* Logo visible solo en móviles */}
          <div className="md:hidden flex justify-center mb-8">
             <span className="text-3xl font-extrabold tracking-tight text-[var(--text-dark)] flex items-center gap-1">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--accent-main)] mr-1">
                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
                <line x1="4" y1="22" x2="4" y2="15"></line>
              </svg>
              Moto<span className="text-[var(--accent-main)]">Care</span>
            </span>
          </div>
          
          <div className="w-full max-w-sm mx-auto my-auto">
            {children}
          </div>
        </div>

      </div>
    </div>
  );
};

export default AuthLayout;