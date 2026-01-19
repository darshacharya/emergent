import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import { toast } from 'sonner';
import { Database, Plus, Upload, Trash2, MessageSquare, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DashboardPage = () => {
  const navigate = useNavigate();
  const [datasources, setDatasources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addType, setAddType] = useState('upload');
  
  const [dbForm, setDbForm] = useState({
    name: '',
    type: 'postgresql',
    connection_string: ''
  });
  
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadName, setUploadName] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadDatasources();
  }, []);

  const loadDatasources = async () => {
    try {
      const response = await axios.get(`${API}/datasources`);
      setDatasources(response.data);
    } catch (error) {
      toast.error('Failed to load data sources');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile || !uploadName) {
      toast.error('Please select a file and provide a name');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('name', uploadName);

    try {
      const response = await axios.post(`${API}/datasources/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success('File uploaded successfully');
      setShowAddDialog(false);
      setUploadFile(null);
      setUploadName('');
      loadDatasources();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDbConnect = async (e) => {
    e.preventDefault();
    
    try {
      await axios.post(`${API}/datasources`, dbForm);
      toast.success('Database connected successfully');
      setShowAddDialog(false);
      setDbForm({ name: '', type: 'postgresql', connection_string: '' });
      loadDatasources();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Connection failed');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this data source?')) return;
    
    try {
      await axios.delete(`${API}/datasources/${id}`);
      toast.success('Data source deleted');
      loadDatasources();
    } catch (error) {
      toast.error('Failed to delete data source');
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return 'N/A';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
  };

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              data-testid="back-to-home-btn"
              variant="ghost"
              size="icon"
              onClick={() => navigate('/')}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2">
              <Database className="w-8 h-8 text-primary" />
              <span className="font-heading font-bold text-2xl">Data Sources</span>
            </div>
          </div>
          
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogTrigger asChild>
              <Button data-testid="add-datasource-btn" className="bg-primary hover:bg-primary/90">
                <Plus className="w-4 h-4 mr-2" />
                Add Data Source
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md" data-testid="add-datasource-dialog">
              <DialogHeader>
                <DialogTitle>Add Data Source</DialogTitle>
              </DialogHeader>
              
              <div className="space-y-4">
                <div className="flex gap-2">
                  <Button
                    data-testid="upload-tab-btn"
                    variant={addType === 'upload' ? 'default' : 'outline'}
                    onClick={() => setAddType('upload')}
                    className="flex-1"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Upload File
                  </Button>
                  <Button
                    data-testid="database-tab-btn"
                    variant={addType === 'database' ? 'default' : 'outline'}
                    onClick={() => setAddType('database')}
                    className="flex-1"
                  >
                    <Database className="w-4 h-4 mr-2" />
                    Connect DB
                  </Button>
                </div>

                {addType === 'upload' ? (
                  <form onSubmit={handleFileUpload} className="space-y-4">
                    <div>
                      <Label htmlFor="upload-name">Name</Label>
                      <Input
                        id="upload-name"
                        data-testid="upload-name-input"
                        placeholder="My Data"
                        value={uploadName}
                        onChange={(e) => setUploadName(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="file-input">File (CSV or XLSX)</Label>
                      <Input
                        id="file-input"
                        data-testid="file-input"
                        type="file"
                        accept=".csv,.xlsx"
                        onChange={(e) => setUploadFile(e.target.files[0])}
                        required
                      />
                    </div>
                    <Button 
                      data-testid="upload-submit-btn"
                      type="submit" 
                      className="w-full" 
                      disabled={uploading}
                    >
                      {uploading ? 'Uploading...' : 'Upload'}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleDbConnect} className="space-y-4">
                    <div>
                      <Label htmlFor="db-name">Name</Label>
                      <Input
                        id="db-name"
                        data-testid="db-name-input"
                        placeholder="Production DB"
                        value={dbForm.name}
                        onChange={(e) => setDbForm({...dbForm, name: e.target.value})}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="db-type">Database Type</Label>
                      <Select 
                        value={dbForm.type} 
                        onValueChange={(value) => setDbForm({...dbForm, type: value})}
                      >
                        <SelectTrigger data-testid="db-type-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="postgresql">PostgreSQL</SelectItem>
                          <SelectItem value="mysql">MySQL</SelectItem>
                          <SelectItem value="mongodb">MongoDB</SelectItem>
                          <SelectItem value="sqlite">SQLite</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="connection-string">Connection String</Label>
                      <Input
                        id="connection-string"
                        data-testid="connection-string-input"
                        placeholder="postgresql://user:pass@host:port/db"
                        value={dbForm.connection_string}
                        onChange={(e) => setDbForm({...dbForm, connection_string: e.target.value})}
                        required
                      />
                    </div>
                    <Button 
                      data-testid="db-connect-submit-btn"
                      type="submit" 
                      className="w-full"
                    >
                      Connect
                    </Button>
                  </form>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-12">
        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading...</p>
          </div>
        ) : datasources.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
            data-testid="empty-state"
          >
            <Database className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-heading font-medium text-xl mb-2">No data sources yet</h3>
            <p className="text-muted-foreground mb-6">Upload a file or connect a database to get started</p>
            <Button 
              data-testid="empty-add-btn"
              onClick={() => setShowAddDialog(true)}
              className="bg-primary hover:bg-primary/90"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Data Source
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {datasources.map((ds, index) => (
              <motion.div
                key={ds.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="p-6 hover:shadow-md transition-shadow duration-200" data-testid={`datasource-card-${index}`}>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        {ds.type === 'csv' || ds.type === 'xlsx' ? (
                          <Upload className="w-5 h-5 text-primary" />
                        ) : (
                          <Database className="w-5 h-5 text-primary" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-heading font-medium text-lg">{ds.name}</h3>
                        <p className="text-sm text-muted-foreground uppercase">{ds.type}</p>
                      </div>
                    </div>
                    <Button
                      data-testid={`delete-btn-${index}`}
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(ds.id)}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                  
                  {ds.file_size && (
                    <div className="space-y-1 mb-4 text-sm">
                      <p className="text-muted-foreground">
                        Size: <span className="text-foreground">{formatFileSize(ds.file_size)}</span>
                      </p>
                      <p className="text-muted-foreground">
                        Rows: <span className="text-foreground">{ds.row_count?.toLocaleString() || 'N/A'}</span>
                      </p>
                    </div>
                  )}
                  
                  <Button
                    data-testid={`chat-btn-${index}`}
                    className="w-full bg-primary hover:bg-primary/90"
                    onClick={() => navigate(`/chat/${ds.id}`)}
                  >
                    <MessageSquare className="w-4 h-4 mr-2" />
                    Start Chatting
                  </Button>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;