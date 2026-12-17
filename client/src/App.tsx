import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import ScriptStudio from './pages/ScriptStudio';
import Storyboard from './pages/Storyboard';
import VideoGen from './pages/VideoGen';
import Editor from './pages/Editor';
import Dubbing from './pages/Dubbing';
import Assets from './pages/Assets';
import Preview from './pages/Preview';
import Billing from './pages/Billing';
import Settings from './pages/Settings';

export default function App() {
  return <Routes>
    <Route path="/" element={<Dashboard />} />
    <Route path="/script" element={<ScriptStudio />} />
    <Route path="/storyboard" element={<Storyboard />} />
    <Route path="/video" element={<VideoGen />} />
    <Route path="/editor" element={<Editor />} />
    <Route path="/dubbing" element={<Dubbing />} />
    <Route path="/assets" element={<Assets />} />
    <Route path="/preview" element={<Preview />} />
    <Route path="/billing" element={<Billing />} />
    <Route path="/settings" element={<Settings />} />
    <Route path="*" element={<Dashboard />} />
  </Routes>;
}
