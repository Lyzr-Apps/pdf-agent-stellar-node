import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'
import {
  FileText,
  Upload,
  Trash2,
  Send,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Loader2,
  AlertCircle,
  CheckCircle,
  File,
  MessageCircle
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import { cn } from '@/lib/utils'

// Agent and RAG configuration
const AGENT_ID = "696d0bcfe1e4c42b224afab0"
const RAG_ID = "696d0bbb3243aa6a02055873"
const COLLECTION_NAME = "knowledgesearchpdfrepositoryru1x"

// TypeScript interfaces based on actual test response
interface Source {
  document_name: string
  page_numbers: number[]
  relevance_snippet: string
}

interface AgentResult {
  answer: string
  sources: Source[]
  confidence: number
  error_reason?: string
}

interface AgentResponse {
  status: 'success' | 'error'
  result: AgentResult
  metadata?: {
    agent_name: string
    timestamp: string
  }
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  response?: AgentResult
  timestamp: Date
}

interface DocumentItem {
  id: string
  filename: string
  size: number
  uploadDate: Date
  status: 'uploading' | 'processing' | 'ready' | 'error'
  progress?: number
}

// Inline component: Document sidebar panel
function DocumentSidebar({
  isCollapsed,
  onToggle,
  documents,
  onUpload,
  onDelete
}: {
  isCollapsed: boolean
  onToggle: () => void
  documents: DocumentItem[]
  onUpload: (files: FileList) => void
  onDelete: (id: string) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files.length > 0) {
      onUpload(e.dataTransfer.files)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  const formatDate = (date: Date) => {
    const today = new Date()
    const diffDays = Math.floor((today.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays} days ago`
    return date.toLocaleDateString()
  }

  if (isCollapsed) {
    return (
      <div className="w-16 border-r border-gray-200 bg-white flex flex-col items-center py-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          className="mb-4"
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-5 w-5" />
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt"
          multiple
          className="hidden"
          onChange={(e) => e.target.files && onUpload(e.target.files)}
        />
      </div>
    )
  }

  return (
    <div className="w-80 border-r border-gray-200 bg-white flex flex-col">
      <div className="p-4 border-b border-gray-200 flex items-center justify-between">
        <h2 className="font-semibold text-gray-900 flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Documents
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>
      </div>

      <div className="p-4">
        <div
          className={cn(
            "border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer",
            isDragging ? "border-blue-500 bg-blue-50" : "border-gray-300 hover:border-gray-400"
          )}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-8 w-8 mx-auto mb-2 text-gray-400" />
          <p className="text-sm font-medium text-gray-700 mb-1">Upload Documents</p>
          <p className="text-xs text-gray-500">Drag & drop or click to browse</p>
          <p className="text-xs text-gray-400 mt-2">PDF, DOCX, TXT</p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && onUpload(e.target.files)}
          />
        </div>
      </div>

      <Separator />

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-2">
          {documents.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              <File className="h-12 w-12 mx-auto mb-2 text-gray-300" />
              <p>No documents uploaded</p>
            </div>
          ) : (
            documents.map((doc) => (
              <Card key={doc.id} className="p-3 hover:bg-gray-50 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <FileText className="h-4 w-4 text-blue-600 flex-shrink-0" />
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {doc.filename}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span>{formatFileSize(doc.size)}</span>
                      <span>•</span>
                      <span>{formatDate(doc.uploadDate)}</span>
                    </div>
                    {doc.status === 'uploading' && (
                      <Progress value={doc.progress || 0} className="h-1 mt-2" />
                    )}
                    {doc.status === 'processing' && (
                      <div className="flex items-center gap-1 mt-2 text-xs text-blue-600">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Processing...</span>
                      </div>
                    )}
                    {doc.status === 'ready' && (
                      <Badge variant="outline" className="mt-2 text-xs">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Ready
                      </Badge>
                    )}
                    {doc.status === 'error' && (
                      <Badge variant="destructive" className="mt-2 text-xs">
                        <AlertCircle className="h-3 w-3 mr-1" />
                        Error
                      </Badge>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 flex-shrink-0"
                    onClick={() => onDelete(doc.id)}
                  >
                    <Trash2 className="h-4 w-4 text-gray-400 hover:text-red-500" />
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

// Inline component: Welcome state with starter questions
function WelcomeState({ onQuestionClick }: { onQuestionClick: (question: string) => void }) {
  const starterQuestions = [
    "What are the key findings in the research documents?",
    "Summarize the main topics discussed",
    "What conclusions are presented?",
    "Are there any statistical data or metrics mentioned?"
  ]

  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-2xl text-center">
        <div className="mb-6">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search className="h-8 w-8 text-blue-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Knowledge Search Agent</h1>
          <p className="text-gray-600">
            Upload documents and ask questions to get intelligent answers with citations
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-700 mb-3">Try asking:</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {starterQuestions.map((question, i) => (
              <button
                key={i}
                onClick={() => onQuestionClick(question)}
                className="p-3 text-left text-sm bg-white border border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors"
              >
                <MessageCircle className="h-4 w-4 inline mr-2 text-blue-600" />
                {question}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// Inline component: Message bubble
function MessageBubble({ message }: { message: Message }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end mb-4">
        <div className="max-w-3xl bg-blue-600 text-white rounded-2xl rounded-tr-sm px-4 py-3">
          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start mb-4">
      <div className="max-w-3xl">
        <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
          {message.response ? (
            <div className="space-y-4">
              <div className="text-sm text-gray-900 whitespace-pre-wrap">
                {message.response.answer}
              </div>

              {message.response.confidence > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Confidence:</span>
                  <Progress value={message.response.confidence * 100} className="h-2 flex-1 max-w-32" />
                  <span className="text-xs text-gray-600 font-medium">
                    {Math.round(message.response.confidence * 100)}%
                  </span>
                </div>
              )}

              {message.response.sources && message.response.sources.length > 0 && (
                <Accordion type="single" collapsible className="border rounded-lg">
                  <AccordionItem value="sources" className="border-none">
                    <AccordionTrigger className="px-4 py-2 text-sm font-medium text-gray-700 hover:no-underline">
                      Sources ({message.response.sources.length})
                    </AccordionTrigger>
                    <AccordionContent className="px-4 pb-4">
                      <div className="space-y-3">
                        {message.response.sources.map((source, idx) => (
                          <div key={idx} className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="text-xs">
                                  [{idx + 1}]
                                </Badge>
                                <span className="text-sm font-medium text-gray-900">
                                  {source.document_name}
                                </span>
                              </div>
                              <span className="text-xs text-gray-500">
                                Page {source.page_numbers.join(', ')}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600 italic">
                              "{source.relevance_snippet}"
                            </p>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              )}

              {message.response.error_reason && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-amber-800">{message.response.error_reason}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Thinking...</span>
            </div>
          )}
        </div>
        <div className="mt-1 ml-4 text-xs text-gray-400">
          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </div>
  )
}

// Main Home component
export default function Home() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleFileUpload = async (files: FileList) => {
    const fileArray = Array.from(files)

    // Add files to documents list with uploading status
    const newDocs: DocumentItem[] = fileArray.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      filename: file.name,
      size: file.size,
      uploadDate: new Date(),
      status: 'uploading',
      progress: 0
    }))

    setDocuments(prev => [...prev, ...newDocs])

    // Simulate upload progress
    for (const doc of newDocs) {
      const interval = setInterval(() => {
        setDocuments(prev => prev.map(d => {
          if (d.id === doc.id && d.status === 'uploading') {
            const newProgress = (d.progress || 0) + 10
            if (newProgress >= 100) {
              clearInterval(interval)
              return { ...d, status: 'processing', progress: 100 }
            }
            return { ...d, progress: newProgress }
          }
          return d
        }))
      }, 200)

      // Simulate processing completion
      setTimeout(() => {
        setDocuments(prev => prev.map(d =>
          d.id === doc.id ? { ...d, status: 'ready' } : d
        ))
      }, 3000)
    }
  }

  const handleDeleteDocument = (id: string) => {
    setDocuments(prev => prev.filter(d => d.id !== id))
  }

  const handleSendMessage = async (content?: string) => {
    const messageContent = content || inputValue.trim()
    if (!messageContent || isLoading) return

    const userMessage: Message = {
      id: Math.random().toString(36).substr(2, 9),
      role: 'user',
      content: messageContent,
      timestamp: new Date()
    }

    const assistantMessage: Message = {
      id: Math.random().toString(36).substr(2, 9),
      role: 'assistant',
      content: '',
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage, assistantMessage])
    setInputValue('')
    setIsLoading(true)

    try {
      const result = await callAIAgent(messageContent, AGENT_ID)

      if (result.success && result.response) {
        const response = result.response as AgentResponse

        setMessages(prev => prev.map(msg =>
          msg.id === assistantMessage.id
            ? { ...msg, response: response.result }
            : msg
        ))
      } else {
        setMessages(prev => prev.map(msg =>
          msg.id === assistantMessage.id
            ? {
                ...msg,
                response: {
                  answer: result.error || 'Sorry, I encountered an error processing your request.',
                  sources: [],
                  confidence: 0,
                  error_reason: result.error
                }
              }
            : msg
        ))
      }
    } catch (error) {
      setMessages(prev => prev.map(msg =>
        msg.id === assistantMessage.id
          ? {
              ...msg,
              response: {
                answer: 'Sorry, I encountered an error processing your request.',
                sources: [],
                confidence: 0,
                error_reason: error instanceof Error ? error.message : 'Unknown error'
              }
            }
          : msg
      ))
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const handleNewChat = () => {
    setMessages([])
    setInputValue('')
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-blue-800 rounded-lg flex items-center justify-center">
            <Search className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Knowledge Search Agent</h1>
            <p className="text-xs text-gray-500">AI-powered document search with citations</p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={handleNewChat}
          className="flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </Button>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Document Sidebar */}
        <DocumentSidebar
          isCollapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          documents={documents}
          onUpload={handleFileUpload}
          onDelete={handleDeleteDocument}
        />

        {/* Chat Area */}
        <div className="flex-1 flex flex-col">
          <ScrollArea className="flex-1">
            <div className="max-w-4xl mx-auto px-6 py-8">
              {messages.length === 0 ? (
                <WelcomeState onQuestionClick={(q) => {
                  setInputValue(q)
                  handleSendMessage(q)
                }} />
              ) : (
                <>
                  {messages.map(msg => (
                    <MessageBubble key={msg.id} message={msg} />
                  ))}
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>
          </ScrollArea>

          {/* Input Section */}
          <div className="border-t border-gray-200 bg-white p-4">
            <div className="max-w-4xl mx-auto">
              <div className="flex gap-3 items-end">
                <div className="flex-1 relative">
                  <Textarea
                    ref={textareaRef}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask anything about your documents..."
                    className="resize-none min-h-[60px] max-h-[200px] pr-12"
                    rows={2}
                  />
                </div>
                <Button
                  onClick={() => handleSendMessage()}
                  disabled={!inputValue.trim() || isLoading}
                  className="h-[60px] px-6 bg-blue-600 hover:bg-blue-700"
                >
                  {isLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      <Send className="h-5 w-5 mr-2" />
                      Ask
                    </>
                  )}
                </Button>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Press Enter to send, Shift+Enter for new line
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
