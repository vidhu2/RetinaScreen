import { motion } from "framer-motion";
import { Activity } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Splash() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-blue-50 to-slate-900 overflow-hidden relative">
      {/* Abstract background elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-500/10 blur-[100px] pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="flex flex-col items-center text-center z-10 p-6"
      >
        <motion.div
          initial={{ scale: 0.8 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="w-24 h-24 bg-white rounded-2xl shadow-xl flex items-center justify-center mb-8 text-primary"
        >
          <Activity size={48} strokeWidth={2.5} />
        </motion.div>
        
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-white mb-6 drop-shadow-sm">
          Retina<span className="text-primary-foreground/90">Screen</span>
        </h1>
        
        <p className="text-xl md:text-2xl text-blue-100 max-w-2xl mb-12 font-medium">
          AI-Powered Anemia Detection at a Glance.
        </p>

        <Link href="/auth">
          <Button size="lg" className="h-14 px-8 text-lg font-semibold shadow-lg hover:shadow-xl transition-all hover:-translate-y-1">
            Get Started
          </Button>
        </Link>
      </motion.div>
    </div>
  );
}
