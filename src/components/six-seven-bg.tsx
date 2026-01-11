import React from "react";

const SixSevenBackground: React.FC = () => {
  return (
    <div className="fixed inset-0 -z-10 bg-[#050705] overflow-hidden flex items-center justify-center pointer-events-none select-none">
      {/* Energetic Structural Gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0f140f] via-[#050705] to-[#1a1205]" />

      {/* Animated Icons Layer - Gray with Color Punch */}
      <div className="flex items-center space-x-12 text-9xl md:text-[14rem] opacity-10 filter contrast-150 brightness-125">
        <div className="animate-float-up-skew">🫴</div>
        <div className="scale-110 brightness-150 saturate-150">😁</div>
        <div className="animate-float-down-skew">🫴</div>
      </div>

      {/* Ambient Depth Orbs - Energetic Orange & Green */}
      <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-emerald-600/10 rounded-full blur-[160px] animate-pulse" />
      <div
        className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-orange-600/10 rounded-full blur-[160px] animate-pulse"
        style={{ animationDelay: "1.5s" }}
      />

      <style>{`
        @keyframes floatUpSkew {
          0%, 100% { transform: translateY(0) skewY(15deg) scale(1.1); }
          50% { transform: translateY(-80px) skewY(-15deg) scale(0.95); }
        }
        @keyframes floatDownSkew {
          0%, 100% { transform: translateY(0) skewY(-15deg) scale(1.1); }
          50% { transform: translateY(80px) skewY(15deg) scale(0.95); }
        }
        .animate-float-up-skew {
          animation: floatUpSkew 3.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .animate-float-down-skew {
          animation: floatDownSkew 3.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
      `}</style>
    </div>
  );
};

export default SixSevenBackground;
