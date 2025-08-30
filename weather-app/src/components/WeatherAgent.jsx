import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  VStack,
  HStack,
  Input,
  Button,
  Text,
  Flex,
  Avatar,
  useColorModeValue,
  IconButton,
  Spinner,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  useToast,
  Divider,
  Badge,
  Container,
  Heading
} from '@chakra-ui/react';
import { 
  FiSend, 
  FiTrash2, 
  FiCloud, 
  FiUser,
  FiRefreshCw
} from 'react-icons/fi';

const WeatherChatInterface = () => {
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const toast = useToast();
  
  // Your college roll number
  const THREAD_ID = "2021300111";
  
  // Updated API endpoint
  const API_ENDPOINT = "https://millions-screeching-vultur.mastra.cloud/api/agents/weatherAgent/stream";
  
  // API Key
  const API_KEY = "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";
  
  // Color mode values
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const chatBg = useColorModeValue('white', 'gray.800');
  const userMsgBg = useColorModeValue('blue.500', 'blue.600');
  const agentMsgBg = useColorModeValue('gray.100', 'gray.700');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Parse streaming response and extract clean text
  const parseStreamingResponse = (rawChunk) => {
    // Split by lines and process each line
    const lines = rawChunk.split('\n');
    let cleanText = '';
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;
      
      // Handle different types of streaming data
      if (trimmedLine.startsWith('0:"') && trimmedLine.endsWith('"')) {
        // Extract token content between quotes
        const token = trimmedLine.slice(3, -1);
        cleanText += token;
      } else if (trimmedLine.startsWith('f:') || 
                 trimmedLine.startsWith('9:') || 
                 trimmedLine.startsWith('a:') || 
                 trimmedLine.startsWith('e:') || 
                 trimmedLine.startsWith('d:')) {
        // Skip metadata lines
        continue;
      } else if (trimmedLine.includes('"') && !trimmedLine.startsWith('0:')) {
        // Try to extract any quoted content
        const matches = trimmedLine.match(/"([^"]*)"/g);
        if (matches) {
          for (const match of matches) {
            const content = match.slice(1, -1);
            if (content && !content.includes(':') && !content.includes('{')) {
              cleanText += content;
            }
          }
        }
      }
    }
    
    return cleanText;
  };

  // Format weather response for better readability
  const formatWeatherResponse = (text) => {
    if (!text) return text;
    
    // Clean up any remaining artifacts
    let formatted = text.replace(/\s+/g, ' ').trim();
    
    // Convert \n escape sequences to actual line breaks
    formatted = formatted.replace(/\\n/g, '\n');
    
    // Add proper spacing around temperature symbols
    formatted = formatted.replace(/(\d+)°C/g, '$1°C');
    
    // Ensure proper line breaks for weather data
    formatted = formatted.replace(/- /g, '\n• ');
    
    // Clean up any double spaces
    formatted = formatted.replace(/\s{2,}/g, ' ');
    
    // Ensure there's proper spacing around bullet points
    formatted = formatted.replace(/\n•/g, '\n• ');
    
    return formatted.trim();
  };
  const sendMessage = async (userMessage) => {
    if (!userMessage.trim()) return;

    const newUserMessage = {
      id: Date.now(),
      role: 'user',
      content: userMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, newUserMessage]);
    setInputValue('');
    setIsLoading(true);
    setError(null);

    try {
      console.log('Sending request to:', API_ENDPOINT);
      console.log('Request payload:', {
        messages: [{ role: "user", content: userMessage }],
        runId: "weatherAgent",
        maxRetries: 2,
        maxSteps: 5,
        temperature: 0.5,
        topP: 1,
        runtimeContext: {},
        threadId: THREAD_ID,
        resourceId: "weatherAgent"
      });

      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: {
          'x-mastra-dev-playground': 'true',
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`,
          'Accept': '*/*',
          'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8,fr;q=0.7',
          'Connection': 'keep-alive'
        },
        body: JSON.stringify({
          messages: [
            {
              role: "user",
              content: userMessage
            }
          ],
          runId: "weatherAgent",
          maxRetries: 2,
          maxSteps: 5,
          temperature: 0.5,
          topP: 1,
          runtimeContext: {},
          threadId: THREAD_ID,
          resourceId: "weatherAgent"
        })
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', Object.fromEntries(response.headers));

      if (!response.ok) {
        const errorText = await response.text();
        console.log('Error response body:', errorText);
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      // Check if response is streaming
      const contentType = response.headers.get('content-type');
      console.log('Content-Type:', contentType);

      const agentMessage = {
        id: Date.now() + 1,
        role: 'agent',
        content: '',
        timestamp: new Date(),
        isStreaming: true
      };
      
      setMessages(prev => [...prev, agentMessage]);

      // Handle streaming response
      if (response.body && response.body.getReader) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let rawResponse = '';
        let cleanResponse = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            const chunk = decoder.decode(value, { stream: true });
            console.log('Raw chunk received:', chunk);
            
            rawResponse += chunk;
            
            // Parse and clean the chunk
            const cleanChunk = parseStreamingResponse(chunk);
            if (cleanChunk) {
              cleanResponse += cleanChunk;
              
              // Format the response for better display
              const formattedResponse = formatWeatherResponse(cleanResponse);
              
              // Update the agent message with cleaned content
              setMessages(prev => 
                prev.map(msg => 
                  msg.id === agentMessage.id 
                    ? { ...msg, content: formattedResponse }
                    : msg
                )
              );
            }
          }
          
          // Final formatting pass
          const finalFormatted = formatWeatherResponse(cleanResponse);
          setMessages(prev => 
            prev.map(msg => 
              msg.id === agentMessage.id 
                ? { ...msg, content: finalFormatted }
                : msg
            )
          );
          
        } catch (streamError) {
          console.error('Streaming error:', streamError);
          // If streaming fails, try to parse the accumulated raw response
          const cleanFallback = parseStreamingResponse(rawResponse);
          const formattedFallback = formatWeatherResponse(cleanFallback);
          
          setMessages(prev => 
            prev.map(msg => 
              msg.id === agentMessage.id 
                ? { ...msg, content: formattedFallback || 'Error processing weather data. Please try again.' }
                : msg
            )
          );
        }
      } else {
        // Fallback for non-streaming response
        const responseText = await response.text();
        console.log('Non-streaming response:', responseText);
        
        const cleanText = parseStreamingResponse(responseText);
        const formattedText = formatWeatherResponse(cleanText);
        
        setMessages(prev => 
          prev.map(msg => 
            msg.id === agentMessage.id 
              ? { ...msg, content: formattedText || responseText }
              : msg
          )
        );
      }
      
      // Mark streaming as complete
      setMessages(prev => 
        prev.map(msg => 
          msg.id === agentMessage.id 
            ? { ...msg, isStreaming: false }
            : msg
        )
      );

    } catch (err) {
      console.error('Error sending message:', err);
      setError(`Failed to connect to weather agent: ${err.message}`);
      toast({
        title: "Connection Error",
        description: err.message.includes('404') 
          ? "Weather agent endpoint not found. Please check the API URL."
          : "Could not connect to the weather agent. Please try again.",
        status: "error",
        duration: 8000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = () => {
    sendMessage(inputValue);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const clearChat = () => {
    setMessages([]);
    setError(null);
    toast({
      title: "Chat Cleared",
      description: "All messages have been cleared.",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
  };

  const retryLastMessage = () => {
    const lastUserMessage = [...messages].reverse().find(msg => msg.role === 'user');
    if (lastUserMessage) {
      sendMessage(lastUserMessage.content);
    }
  };

  const MessageBubble = ({ message }) => {
    const isUser = message.role === 'user';
    
    return (
      <Flex justify={isUser ? 'flex-end' : 'flex-start'} mb={4}>
        <HStack
          maxW="70%"
          spacing={3}
          flexDirection={isUser ? 'row-reverse' : 'row'}
        >
          <Avatar
            size="sm"
            icon={isUser ? <FiUser /> : <FiCloud />}
            bg={isUser ? 'blue.500' : 'green.500'}
          />
          <Box
            bg={isUser ? userMsgBg : agentMsgBg}
            color={isUser ? 'white' : 'inherit'}
            px={4}
            py={3}
            borderRadius="lg"
            borderTopLeftRadius={isUser ? 'lg' : 'sm'}
            borderTopRightRadius={isUser ? 'sm' : 'lg'}
            position="relative"
          >
            <Text fontSize="sm" lineHeight="1.5" whiteSpace="pre-line">
              {message.content || (message.isStreaming ? '' : 'No response received')}
            </Text>
            {message.isStreaming && (
              <HStack mt={2} spacing={1}>
                <Spinner size="xs" />
                <Text fontSize="xs" opacity={0.7}>
                  Typing...
                </Text>
              </HStack>
            )}
            <Text
              fontSize="xs"
              opacity={0.7}
              mt={2}
              textAlign={isUser ? 'right' : 'left'}
            >
              {message.timestamp.toLocaleTimeString()}
            </Text>
          </Box>
        </HStack>
      </Flex>
    );
  };

  return (
    <Container maxW="4xl" h="100vh" p={0}>
      <VStack h="100%" bg={bgColor} spacing={0}>
        {/* Header */}
        <Box
          w="100%"
          bg={chatBg}
          borderBottom="1px"
          borderColor={borderColor}
          px={6}
          py={4}
        >
          <HStack justify="space-between">
            <HStack spacing={3}>
              <Avatar size="md" icon={<FiCloud />} bg="green.500" />
              <VStack align="start" spacing={0}>
                <Heading size="md">Weather Agent</Heading>
                <HStack spacing={2}>
                  <Badge colorScheme="green" size="sm">Online</Badge>
                  <Text fontSize="sm" color="gray.500">
                    Ask me about weather conditions!
                  </Text>
                </HStack>
              </VStack>
            </HStack>
            <HStack>
              {error && (
                <IconButton
                  icon={<FiRefreshCw />}
                  size="sm"
                  variant="ghost"
                  onClick={retryLastMessage}
                  aria-label="Retry last message"
                  isDisabled={isLoading}
                />
              )}
              <IconButton
                icon={<FiTrash2 />}
                size="sm"
                variant="ghost"
                onClick={clearChat}
                aria-label="Clear chat"
                isDisabled={isLoading || messages.length === 0}
              />
            </HStack>
          </HStack>
        </Box>

        {/* Chat Messages */}
        <Box
          flex="1"
          w="100%"
          overflowY="auto"
          bg={chatBg}
          px={6}
          py={4}
        >
          {messages.length === 0 ? (
            <VStack spacing={4} justify="center" h="100%" opacity={0.6}>
              <Avatar size="xl" icon={<FiCloud />} bg="green.500" />
              <VStack spacing={2}>
                <Text fontSize="lg" fontWeight="bold">
                  Welcome to Weather Agent!
                </Text>
                <Text fontSize="sm" textAlign="center" maxW="md">
                  I'm here to help you with weather information. Ask me about current conditions, forecasts, or weather in any location!
                </Text>
              </VStack>
              <VStack spacing={2}>
                <Text fontSize="xs" color="gray.500">Try asking:</Text>
                <VStack spacing={1}>
                  <Text fontSize="xs" color="gray.400">"What's the weather in New York?"</Text>
                  <Text fontSize="xs" color="gray.400">"Will it rain tomorrow?"</Text>
                  <Text fontSize="xs" color="gray.400">"Show me the 5-day forecast"</Text>
                </VStack>
              </VStack>
            </VStack>
          ) : (
            <VStack spacing={4} align="stretch">
              {messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}
              {isLoading && messages[messages.length - 1]?.role === 'user' && (
                <Flex justify="flex-start" mb={4}>
                  <HStack spacing={3}>
                    <Avatar size="sm" icon={<FiCloud />} bg="green.500" />
                    <Box
                      bg={agentMsgBg}
                      px={4}
                      py={3}
                      borderRadius="lg"
                      borderTopLeftRadius="sm"
                    >
                      <HStack spacing={2}>
                        <Spinner size="sm" />
                        <Text fontSize="sm">Weather agent is thinking...</Text>
                      </HStack>
                    </Box>
                  </HStack>
                </Flex>
              )}
              <div ref={messagesEndRef} />
            </VStack>
          )}
        </Box>

        {/* Error Display */}
        {error && (
          <Box w="100%" px={6} py={2}>
            <Alert status="error" size="sm" borderRadius="md">
              <AlertIcon />
              <AlertTitle fontSize="sm">Error:</AlertTitle>
              <AlertDescription fontSize="sm">{error}</AlertDescription>
            </Alert>
          </Box>
        )}

        {/* Message Input */}
        <Box
          w="100%"
          bg={chatBg}
          borderTop="1px"
          borderColor={borderColor}
          px={6}
          py={4}
        >
          <HStack spacing={3}>
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask about weather conditions..."
              isDisabled={isLoading}
              bg={useColorModeValue('white', 'gray.700')}
              border="1px"
              borderColor={borderColor}
              _focus={{
                borderColor: 'blue.500',
                boxShadow: '0 0 0 1px blue.500'
              }}
            />
            <Button
              onClick={handleSubmit}
              colorScheme="blue"
              isDisabled={isLoading || !inputValue.trim()}
              leftIcon={<FiSend />}
              px={6}
            >
              Send
            </Button>
          </HStack>
          <Text fontSize="xs" color="gray.500" mt={2} textAlign="center">
            Thread ID: {THREAD_ID} • Press Enter to send
          </Text>
        </Box>
      </VStack>
    </Container>
  );
};

export default WeatherChatInterface;