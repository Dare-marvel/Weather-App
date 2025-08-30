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
  
  // Replace this with your actual college roll number
  const THREAD_ID = "2021300101";
  
  const API_ENDPOINT = "https://brief-thousands-sunset-9fcb1c78-485f-4967-ac04-2759a8fa1462.mastra.cloud/api/agents/weatherAgent/stream";
  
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

  // Handle API call to weather agent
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
      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: {
          'Accept': '*/*',
          'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8,fr;q=0.7',
          'Connection': 'keep-alive',
          'Content-Type': 'application/json',
          'x-mastra-dev-playground': 'true'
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

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      // Handle streaming response
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let agentResponse = '';
      
      const agentMessage = {
        id: Date.now() + 1,
        role: 'agent',
        content: '',
        timestamp: new Date(),
        isStreaming: true
      };
      
      setMessages(prev => [...prev, agentMessage]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value);
        agentResponse += chunk;
        
        // Update the agent message with streaming content
        setMessages(prev => 
          prev.map(msg => 
            msg.id === agentMessage.id 
              ? { ...msg, content: agentResponse }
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
      setError(err.message);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        status: "error",
        duration: 5000,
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
            <Text fontSize="sm" lineHeight="1.5">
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