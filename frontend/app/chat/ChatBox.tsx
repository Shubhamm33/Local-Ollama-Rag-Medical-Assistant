"use client"

import React from 'react'
import { useState, useEffect, useCallback } from "react";
import { makeReq } from '../lib/api';
import { TestResponse } from '../types/request';

const ChatBox = () => {
    const [temp, setTemp] = useState("Testing..");

    const handleReq = useCallback(async ()=>{
        const data = await makeReq("");
        console.log(data);
        if (data) {
            setTemp(data.message)
        }

    }, [temp])


    return (
        <div>
            <h2 className='underline my-3'>ChatBox</h2>
            <div>{temp}</div>
            <button onClick={handleReq} className='bg-red-500 text-white font-semibold rounded-md m-2 p-2'>Press</button>
        </div>
    )
}

export default ChatBox