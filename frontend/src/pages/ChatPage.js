import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import { toast } from 'sonner';
import { ArrowLeft, Send, Loader2, Database, BarChart3, Table as TableIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar, Line, Pie } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend);

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ChatPage = () => {
  const { datasourceId } = useParams();
  const navigate = useNavigate();
  const [datasource, setDatasource] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    loadDatasource();
    loadChatHistory();
    loadPreview();
  }, [datasourceId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadDatasource = async () => {
    try {
      const response = await axios.get(`${API}/datasources`);
      const ds = response.data.find(d => d.id === datasourceId);
      setDatasource(ds);
    } catch (error) {
      toast.error('Failed to load data source');
    }
  };

  const loadChatHistory = async () => {
    try {
      const response = await axios.get(`${API}/chat/history/${datasourceId}`);
      setMessages(response.data);
    } catch (error) {
      console.error('Failed to load chat history', error);
    }
  };

  const loadPreview = async () => {
    try {
      const response = await axios.get(`${API}/datasources/${datasourceId}/preview?limit=10`);
      setPreview(response.data);
    } catch (error) {
      console.error('Failed to load preview', error);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    setLoading(true);
    const userMessage = input;
    setInput('');

    try {
      const response = await axios.post(`${API}/chat`, {
        datasource_id: datasourceId,
        message: userMessage
      });

      await loadChatHistory();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const renderMessage = (message) => {
    if (message.role === 'user') {
      return (
        <div className="flex justify-end" data-testid={`user-message-${message.id}`}>
          <div className="bg-primary text-primary-foreground rounded-lg px-4 py-3 max-w-[80%]">
            <p className="text-sm">{message.content}</p>
          </div>
        </div>
      );
    }

    return (
      <div className="flex justify-start" data-testid={`assistant-message-${message.id}`}>
        <div className="bg-secondary rounded-lg px-4 py-3 max-w-[80%] space-y-4">
          <p className="text-sm leading-relaxed">{message.content}</p>
          
          {message.result_type === 'chart' && message.result_data && (
            <div className="mt-4">
              {renderChart(message.result_data)}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderChart = (data) => {
    const chartData = {
      labels: data.data?.labels || [],
      datasets: [{
        label: data.data?.label || 'Data',
        data: data.data?.values || [],
        backgroundColor: 'rgba(0, 47, 167, 0.2)',
        borderColor: 'rgba(0, 47, 167, 1)',
        borderWidth: 2
      }]
    };

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'top'
        }
      }
    };

    if (data.chart_type === 'bar') {
      return <div className="h-64"><Bar data={chartData} options={options} /></div>;
    } else if (data.chart_type === 'line') {
      return <div className="h-64"><Line data={chartData} options={options} /></div>;
    } else if (data.chart_type === 'pie') {
      return <div className="h-64"><Pie data={chartData} options={options} /></div>;
    }

    return null;
  };

  return (
    <div className="h-screen flex flex-col bg-background">
      <nav className="border-b border-border bg-background">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              data-testid="back-to-dashboard-btn"
              variant="ghost"
              size="icon"
              onClick={() => navigate('/dashboard')}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            {datasource && (
              <div className="flex items-center gap-2">
                <Database className="w-6 h-6 text-primary" />
                <div>
                  <h2 className="font-heading font-medium text-lg">{datasource.name}</h2>
                  <p className="text-xs text-muted-foreground uppercase">{datasource.type}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-0 overflow-hidden">
        <div className="md:col-span-8 flex flex-col">
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4" data-testid="chat-messages-container">
            {messages.length === 0 && (
              <div className="h-full flex items-center justify-center">
                <div className="text-center space-y-4">
                  <BarChart3 className="w-16 h-16 text-muted-foreground mx-auto" />
                  <div>
                    <h3 className="font-heading font-medium text-xl mb-2">Start a conversation</h3>
                    <p className="text-muted-foreground">Ask questions about your data in natural language</p>
                  </div>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p>Try asking:</p>
                    <div className="space-y-1">
                      <p className="text-foreground">"Show me the top 10 rows"</p>
                      <p className="text-foreground">"What's the average value?"</p>
                      <p className="text-foreground">"Create a chart of sales by month"</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
              >
                {renderMessage(message)}
              </motion.div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-secondary rounded-lg px-4 py-3">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-border px-6 py-4 bg-background">
            <form onSubmit={handleSendMessage} className="flex gap-2">
              <Input
                data-testid="chat-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question about your data..."
                className="flex-1"
                disabled={loading}
              />
              <Button 
                data-testid="send-message-btn"
                type="submit" 
                disabled={loading || !input.trim()}
                className="bg-primary hover:bg-primary/90"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </form>
          </div>
        </div>

        <div className="md:col-span-4 border-l border-border bg-secondary/30 overflow-y-auto">
          <div className="p-6 space-y-6">
            <div>
              <h3 className="font-heading font-medium text-lg mb-4 flex items-center gap-2">
                <TableIcon className="w-5 h-5 text-primary" />
                Data Preview
              </h3>
              
              {preview ? (
                <Card className="p-4" data-testid="data-preview-card">
                  <div className="space-y-2 text-sm mb-4">
                    <p className="text-muted-foreground">
                      Total Rows: <span className="text-foreground font-medium">{preview.total_rows?.toLocaleString()}</span>
                    </p>
                    <p className="text-muted-foreground">
                      Columns: <span className="text-foreground font-medium">{preview.columns?.length}</span>
                    </p>
                  </div>
                  
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border">
                          {preview.columns?.slice(0, 3).map((col, i) => (
                            <th key={i} className="text-left py-2 px-2 font-medium">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {preview.data?.slice(0, 5).map((row, i) => (
                          <tr key={i} className="border-b border-border">
                            {preview.columns?.slice(0, 3).map((col, j) => (
                              <td key={j} className="py-2 px-2 truncate max-w-[100px]">
                                {String(row[col])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              ) : (
                <p className="text-sm text-muted-foreground">Loading preview...</p>
              )}
            </div>

            <div>
              <h3 className="font-heading font-medium text-lg mb-4">Quick Questions</h3>
              <div className="space-y-2">
                {[
                  'Show me the first 10 rows',
                  'What columns are available?',
                  'Give me summary statistics',
                  'Show distribution of values'
                ].map((question, i) => (
                  <Button
                    key={i}
                    data-testid={`quick-question-${i}`}
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-left h-auto py-2"
                    onClick={() => setInput(question)}
                  >
                    {question}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
