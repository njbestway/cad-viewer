export default {
  ACAD: {
    hatch: {
      description: 'Creates hatch fills with a ribbon-based contextual workflow'
    },
    layer: {
      description: 'Layer properties manager'
    },
    md: {
      description: 'Opens the Missing / External Resources palette for fonts, images, and xrefs'
    },
    xref: {
      description: 'Opens the Missing / External Resources palette on the Xrefs tab'
    },
    properties: {
      description: 'Entity properties palette'
    },
    find: {
      description: 'Opens the Find palette to search text, multiline text, attributes and text in blocks, dimensions, leaders and tables across layouts'
    },
    countlist: {
      description: 'Opens the Count palette to display and manage counted blocks'
    },
    mem: {
      description: 'Opens the Memory profile palette to analyze drawing memory usage'
    },
    pttype: {
      description: 'Specifies the display style and size of point objects'
    },
    qselect: {
      description: 'Creates a selection set by filtering objects with type and property conditions'
    },
    units: {
      description: 'Sets linear and angular unit formats, precision, angle direction, and insertion scaling units'
    },
    style: {
      description: 'Creates, modifies, or specifies text styles for text and multiline text'
    },
    mleaderstyle: {
      description: 'Creates and modifies multileader styles for multileader objects'
    },
    attedit: {
      description: 'Edits attribute values and display properties of a block reference'
    },
    bsearch: {
      description: 'Smart Blocks: finds identical geometry and converts it into blocks',
      prompt: 'Select objects to search for'
    },
    bdetect: {
      description: 'Smart Blocks: finds repeated objects in the drawing and converts them into blocks'
    },
    attdef: {
      description: 'Creates an attribute definition for a block'
    },
    classicgroup: {
      description: 'Opens the Object Grouping dialog to create and manage groups'
    },
    matchprop: {
      description: 'Applies the properties of a selected source object to destination objects',
      writeRequired: 'Open the drawing in edit mode to use MATCHPROP',
      sourcePrompt: 'Select source object: ',
      destPrompt: 'Select destination object(s) or [Settings]: ',
      settingsKeyword: 'Settings',
      applied: 'Properties applied to {count} object(s)'
    },
    purge: {
      description: 'Removes unused items such as block definitions, layers, linetypes, text styles and dimension styles',
      writeRequired: 'Open the drawing in edit mode to use PURGE'
    },
    layerstate: {
      description: 'Saves, restores and manages named layer states'
    },
    selectsimilar: {
      description: 'Selects all objects of the same type and layer as the selected objects',
      prompt: 'Select objects to match: ',
      selected: '{count} similar object(s) selected'
    },
    centermark: {
      description: 'Creates center marks at the centers of selected circles and arcs',
      writeRequired: 'Open the drawing in edit mode to use CENTERMARK',
      prompt: 'Select circles or arcs: ',
      none: 'No circles or arcs in the selection',
      created: '{count} center mark(s) created'
    },
    centerline: {
      description: 'Creates a center line between two circles, arcs or parallel lines',
      writeRequired: 'Open the drawing in edit mode to use CENTERLINE',
      prompt: 'Select two circles, arcs or parallel lines: ',
      needTwo: 'Select exactly two objects',
      created: 'Center line created',
      invalid: 'The selection must be two circles/arcs or two parallel lines'
    },
    activityinsights: {
      description: 'Opens the Activity Insights palette with a timeline of commands and drawing changes'
    },
    bedit: {
      description: 'Opens the block editor to modify a block definition',
      writeRequired: 'Open the drawing in edit mode to use BEDIT',
      prompt: 'Select block reference: ',
      notBlock: 'The selected object is not a block reference',
      notFound: 'Block definition not found',
      protected: 'This block definition cannot be edited',
      alreadyEditing: 'A block editor session is already open',
      started: 'Editing block "{name}" — save or discard from the editor bar'
    },
    dataextraction: {
      description: 'Extracts object quantities and properties to an Excel or CSV table'
    }
  },
  USER: {}
}
