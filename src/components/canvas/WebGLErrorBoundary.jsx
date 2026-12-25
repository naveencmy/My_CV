import { Component } from 'react';
import TopologyFallback from './TopologyFallback';

export default class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return <TopologyFallback />;
    }
    return this.props.children;
  }
}

