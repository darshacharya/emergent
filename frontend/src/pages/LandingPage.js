import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Database, Upload, MessageSquare, BarChart3, Zap, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

const LandingPage = () => {
  const navigate = useNavigate();

  const features = [
    {
      icon: Database,
      title: 'Multi-Database Support',
      description: 'Connect to PostgreSQL, MySQL, MongoDB, SQLite seamlessly'
    },
    {
      icon: Upload,
      title: 'File Upload',
      description: 'Upload CSV and Excel files up to 200MB for instant analysis'
    },
    {
      icon: MessageSquare,
      title: 'Natural Language Queries',
      description: 'Ask questions in plain English, powered by Gemini AI'
    },
    {
      icon: BarChart3,
      title: 'Smart Visualizations',
      description: 'Auto-generate charts, tables, and graphs from your data'
    },
    {
      icon: Zap,
      title: 'Lightning Fast',
      description: 'Optimized for speed with instant query responses'
    },
    {
      icon: Shield,
      title: 'Secure & Scalable',
      description: 'Enterprise-grade security with horizontal scalability'
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-8 h-8 text-primary" />
            <span className="font-heading font-bold text-2xl">DataViz Dialogue</span>
          </div>
          <Button 
            data-testid="nav-get-started-btn"
            onClick={() => navigate('/dashboard')}
            className="bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            Get Started
          </Button>
        </div>
      </nav>

      <section className="max-w-7xl mx-auto px-6 py-20 md:py-32">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center space-y-6 mb-16"
        >
          <h1 className="font-heading font-bold text-4xl md:text-5xl lg:text-6xl tracking-tight">
            Chat with Your Data
            <br />
            <span className="text-primary">Using Natural Language</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Connect any database or upload files. Ask questions in plain English. 
            Get instant insights with AI-powered analysis and visualizations.
          </p>
          <div className="flex gap-4 justify-center pt-4">
            <Button 
              data-testid="hero-get-started-btn"
              onClick={() => navigate('/dashboard')}
              size="lg"
              className="bg-primary hover:bg-primary/90 text-primary-foreground h-12 px-8"
            >
              Start Analyzing Data
            </Button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="rounded-lg border border-border overflow-hidden shadow-sm"
        >
          <img 
            src="https://images.unsplash.com/photo-1765046255479-669cf07a0230?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxOTB8MHwxfHNlYXJjaHwxfHxtaW5pbWFsaXN0JTIwYWJzdHJhY3QlMjBkYXRhJTIwdmlzdWFsaXphdGlvbnxlbnwwfHx8fDE3Njg3OTg1NDN8MA&ixlib=rb-4.1.0&q=85"
            alt="Data Visualization"
            className="w-full h-96 object-cover"
          />
        </motion.div>
      </section>

      <section className="bg-secondary py-20">
        <div className="max-w-7xl mx-auto px-6">
          <motion.h2 
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="font-heading font-bold text-3xl tracking-tight text-center mb-12"
          >
            Powerful Features for Data Analysis
          </motion.h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="bg-background rounded-lg border border-border p-6 hover:shadow-md transition-shadow duration-200"
                data-testid={`feature-card-${index}`}
              >
                <feature.icon className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-heading font-medium text-xl mb-2">{feature.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-6 text-center text-sm text-muted-foreground">
          <p>© 2025 DataViz Dialogue. Built with FastAPI, React, and Gemini AI.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;